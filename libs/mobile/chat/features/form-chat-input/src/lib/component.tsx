import { Observable, when } from '@legendapp/state';
import { useSelector } from '@legendapp/state/react';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { PasteEventPayload, TextInputWrapper } from 'expo-paste-input';
import { xor } from 'lodash-es';
import { ReactElement, useEffect, useMemo, useRef, useState } from 'react';
import { Control, FieldValues, Path, useController } from 'react-hook-form';
import { TextInputInstance } from 'react-native';
import { AttachedChatItems } from '@open-webui-react-native/mobile/chat/features/attached-chat-items';
import { SoundWaveRecorder } from '@open-webui-react-native/mobile/chat/features/sound-wave-recorder';
import { SuggestionsList } from '@open-webui-react-native/mobile/chat/features/suggestions-list';
import { useVoiceModeModal, voiceModeState$ } from '@open-webui-react-native/mobile/chat/features/voice-mode-modal';
import { speechStreamingService } from '@open-webui-react-native/mobile/shared/data-access/speech-streaming-service';
import {
  ImagePreviewModal,
  useImagePreview,
} from '@open-webui-react-native/mobile/shared/features/image-preview-modal';
import { AppTextInput, AppInputProps, View, IconButton } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import {
  appConfigurationApi,
  ChatGenerationOption,
  chatApi,
  chatSelectionState$,
  ChatResponse,
  chatTerminalState$,
  filesApi,
  foldersApi,
  ProcessStatusResponse,
  getAvailableGenerationOptions,
  getChatSelectionForModel,
  getSelectableTerminals,
  isFeaturePermitted,
  isTerminalSavedWithChat,
  modelsApi,
  NEW_CHAT_SELECTION_KEY,
  resolveChatTerminalId,
  resolveDefaultGenerationOptions,
  resolveDefaultToolIds,
  tasksApi,
  Terminal,
  terminalsApi,
  toolsApi,
  updateChatSelection,
  usersApi,
} from '@open-webui-react-native/shared/data-access/api';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import {
  AttachedImage,
  AttachedListItem,
  AttachmentStatus,
  FileData,
  FileProcessStatus,
  FileType,
  ImageData,
  PickedImageData,
} from '@open-webui-react-native/shared/data-access/common';
import { withOfflineGuard } from '@open-webui-react-native/shared/features/network';
import { FeatureID, isFeatureEnabled } from '@open-webui-react-native/shared/utils/feature-flag';
import { toDataUrl } from '@open-webui-react-native/shared/utils/files';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import {
  AttachmentsMenuSheet,
  ChatInputBottomRow,
  ChatSettingsSheet,
  SelectOptionIcon,
  TerminalButton,
} from './components';
import { useTerminalLabels } from './hooks';
import { copyAndCompressImage, insertTextAtSelection, TextSelection } from './utils';

interface FormChatInputProps<T extends FieldValues> extends AppInputProps {
  name: Path<T>;
  control: Control<T>;
  onSubmit: (options: Array<ChatGenerationOption>, terminalId?: string) => void;
  attachedItems: Observable<Array<AttachedListItem>>;
  onItemAttached: (item: AttachedListItem) => void;
  onDeleteItemPress: (id: string) => void;
  attachedImages: Observable<Array<ImageData>>;
  onImageUploaded: (image: PickedImageData) => void;
  onDeleteImagePress: (fileName: string) => void;
  chat?: ChatResponse;
  modelId?: string;
  pickedModelId?: string;
  // NOTE: The folder selected for a chat that does not exist yet; an existing chat brings its own.
  folderId?: string;
  onChatCreated?: (id: string) => void;
  isLoading?: boolean;
  // NOTE: Blocks only the send button: typing and the other buttons stay available.
  isSubmitLoading?: boolean;
  isSuggestionShown?: boolean;
  isResponseGenerating?: boolean;
  isMessageQueueEnabled?: boolean;
  isTerminalLocked?: boolean;
  inputRerenderKey?: number;
}

export interface FormChatInputSchema {
  inputValue: string;
}

export function FormChatInput<T extends FieldValues>({
  name,
  control,
  onSubmit,
  attachedItems,
  onItemAttached,
  onDeleteItemPress,
  attachedImages,
  onImageUploaded,
  onDeleteImagePress,
  chat,
  modelId,
  pickedModelId,
  folderId,
  onChatCreated,
  isLoading,
  isSubmitLoading,
  isSuggestionShown,
  isResponseGenerating,
  isMessageQueueEnabled,
  isTerminalLocked,
  inputRerenderKey,
  ...restProps
}: FormChatInputProps<T>): ReactElement {
  const translate = useTranslation('CHAT.FORM_CHAT_INPUT');
  const terminalLabels = useTerminalLabels();
  const isTerminalEnabled = isFeatureEnabled(FeatureID.TERMINAL);

  const { data: config } = appConfigurationApi.useGetAppConfiguration();
  const { data: tools } = toolsApi.useGetTools();
  const {
    data: terminals,
    isError: isTerminalListFailed,
    isFetching: isTerminalListFetching,
  } = terminalsApi.useGetTerminals({
    enabled: isTerminalEnabled,
  });
  const chatFolderId = chat ? chat.folderId : folderId;
  const { folderTerminal, isLoading: isFolderLoading } = foldersApi.useGetFolderTerminal(chatFolderId);
  const { mutate: saveChatTerminal } = chatApi.useSaveChatTerminal(chat?.id);
  const { data: models } = modelsApi.useGetModels();
  const { data: userSettings } = usersApi.useGetUserSettings();
  const stopChatTasksMutation = tasksApi.useStopChatTasks(chat?.id);

  const { field } = useController({ control, name });

  const isOfflineMode = useSelector(appState$.isOfflineMode);
  const items = useSelector(attachedItems);
  const images = useSelector(attachedImages);
  // NOTE: Only a document the server is still reading carries an unsettled status in its upload response; a
  // knowledge-base file is already processed and an image linked as a webpage is never processed.
  const processingFileIds = items.flatMap((item) =>
    item?.kind === FileType.FILE &&
    (item.file.data?.status === FileProcessStatus.PENDING || item.file.data?.status === FileProcessStatus.PROCESSING)
      ? [item.file.id]
      : [],
  );

  // NOTE: A settled status is written into the attached file: that ends its polling, and the message is built
  // from it, so a failed file is left out. The server's reason (0.14.0+) is shown, as the web does.
  const handleFileProcessSettled = (id: string, { status, error }: ProcessStatusResponse): void => {
    if (status === FileProcessStatus.FAILED && error) {
      ToastService.showError(error);
    }

    attachedItems.set((prev) =>
      prev.map((item) =>
        item?.kind === FileType.FILE && item.file.id === id
          ? { ...item, file: new FileData({ ...item.file, data: { ...item.file.data, status, error } }) }
          : item,
      ),
    );
  };
  const polledFileProcessStatuses = filesApi.useGetFilesProcessStatus(processingFileIds, handleFileProcessSettled);
  // NOTE: A webpage or a knowledge-base file arrives already processed, possibly failed: its own status counts
  // until a polled one replaces it.
  const fileProcessStatuses: Record<string, FileProcessStatus> = {
    ...Object.fromEntries(
      items.flatMap((item) =>
        item?.kind === FileType.FILE && item.file.data?.status ? [[item.file.id, item.file.data.status]] : [],
      ),
    ),
    ...polledFileProcessStatuses,
  };

  const inputRef = useRef<TextInputInstance>(null);
  const inputSelectionRef = useRef<TextSelection | null>(null);
  const shouldFocusInputRef = useRef<boolean>(false);
  // NOTE: Chat replaces the input while a message is edited or a change suggested. Back, the input must not apply the
  // pick's default again over a Terminal chosen since, so it starts from the pick; one picked meanwhile brings none.
  const terminalModelIdRef = useRef(chat ? pickedModelId : undefined);
  const [isMicrophonePreparing, setIsMicrophonePreparing] = useState<boolean>(false);
  const [isDictateMode, setIsDictateMode] = useState<boolean>(false);
  // NOTE: The folder in which the person replaced the Terminal it suggests to a new chat.
  const [folderIdWithOwnTerminal, setFolderIdWithOwnTerminal] = useState<string | null>();
  // NOTE: Open WebUI answers 403 to transcription without `chat.stt`; Voice mode also needs `chat.call`, as in the web.
  const isDictationPermitted = isFeaturePermitted('chat', 'stt', true);
  const isVoiceModePermitted =
    isFeatureEnabled(FeatureID.VOICE_MODE) && isDictationPermitted && isFeaturePermitted('chat', 'call', true);

  // NOTE: The chat being composed has no id yet, so its selection is parked under a placeholder
  // key that `useCreateNewChat` moves onto the real id once the chat exists.
  const selectionKey = chat?.id ?? NEW_CHAT_SELECTION_KEY;
  const storedSelection = useSelector(chatSelectionState$[selectionKey]);
  const selection = getChatSelectionForModel(storedSelection, modelId);
  const pickedTerminalId = useSelector(chatTerminalState$[selectionKey]);

  const model = models?.find(({ id }) => id === modelId);

  // NOTE: As on the web, a row without a name gets the web's default and is searched by it.
  const availableTerminals = getSelectableTerminals(terminals, isTerminalListFailed).map(
    (terminal) => new Terminal({ ...terminal, name: terminal.name || terminalLabels.defaultName }),
  );
  const isTerminalSetByFolder = Boolean(folderTerminal?.isFixed);
  // NOTE: As on the web, the folder's Terminal goes before the model's default in a new chat; a suggested one gives way
  // to the person's own pick.
  const newChatTerminalId =
    folderTerminal && (isTerminalSetByFolder || folderIdWithOwnTerminal !== chatFolderId)
      ? folderTerminal.id
      : pickedTerminalId;
  const selectedTerminalId = chat
    ? resolveChatTerminalId({ chat, pickedTerminalId, folderTerminal, terminals: availableTerminals })
    : newChatTerminalId;
  const selectedTerminal = availableTerminals.find(({ id }) => id === selectedTerminalId);
  const defaultTerminalId = availableTerminals.find(({ id }) => id === model?.info?.meta?.terminalId)?.id;
  const isTerminalListSettled = !isTerminalListFetching && (Boolean(terminals) || isTerminalListFailed);
  // NOTE: Until it is known, neither a message nor a pick may go: the server refuses a chat on another Terminal.
  const isFolderTerminalLoading = isFolderLoading || (Boolean(folderTerminal) && isTerminalListFetching);
  const isTerminalChoiceLocked = isTerminalLocked || isTerminalSetByFolder || isFolderTerminalLoading;
  // NOTE: The model whose default Terminal the input takes: a new chat's model; in an opened chat only one the person
  // picks, so opening a chat changes nothing, a model the screen falls back to included.
  const terminalModelId = chat ? pickedModelId : modelId;
  // NOTE: The model's default is saved with the chat like a pick by hand, so it waits for the reply to end too.
  const isDefaultTerminalWaiting = Boolean(isTerminalLocked) && isTerminalSavedWithChat(chat?.id);

  const defaultToolIds = useMemo(
    () => resolveDefaultToolIds({ model, tools, uiSettings: userSettings?.ui }),
    [model, tools, userSettings],
  );

  const availableGenerationOptions = getAvailableGenerationOptions(model, config);

  const selectedToolIds = selection.toolIds ?? defaultToolIds;
  const selectedGenerationOptions =
    selection.generationOptions ??
    resolveDefaultGenerationOptions({ model, availableOptions: availableGenerationOptions });

  const { handleImagePress, selectedImageIndex, isPreviewVisible, handleCloseImagePress } = useImagePreview();
  const { present: openVoiceModeModal } = useVoiceModeModal();

  const isInputEmpty = !field.value?.trim() && items.length === 0 && images.length === 0;
  // NOTE: The web app queues a message sent while its images upload; here sending simply waits.
  const isImageUploading = images.some((image) => image?.status === AttachmentStatus.UPLOADING);
  // NOTE: As on the web, a document is sent only once the server has read it; a failed one is left out. A file
  // whose status request failed has no settled status, so it keeps blocking until it is removed.
  const hasUnprocessedFile = processingFileIds.length > 0;

  const isKnowledgeCollectionAttached = (id: string): boolean =>
    items.some((item) => item?.kind === FileType.COLLECTION && item.collection.id === id);

  const isKnowledgeFileAttached = (id: string): boolean =>
    items.some((item) => item?.kind === FileType.FILE && item.isFromKnowledge && item.file.id === id);

  const attachedChatIds = items.flatMap((item) => (item?.kind === FileType.CHAT ? [item.chat.id] : []));

  const imagesForPreview = images.flatMap((image, index) =>
    image
      ? [
          {
            ...new AttachedImage({ url: toDataUrl(image.base64) }),
            index,
          },
        ]
      : [],
  );

  const onVoiceModePress = withOfflineGuard(async (): Promise<void> => {
    if (!modelId) {
      return ToastService.showError(translate('TEXT_MODEL_NOT_SELECTED'));
    }
    setIsMicrophonePreparing(true);
    await openVoiceModeModal({ chatId: chat?.id, modelId });
    setIsMicrophonePreparing(false);

    // NOTE: Voice mode creates the new chat itself, and the chat takes this Terminal; once Voice mode closes, the next
    // new chat starts from the model's default Terminal again.
    if (!chat && defaultTerminalId) {
      await when(() => !voiceModeState$.isVisible.get());

      if (!chatTerminalState$[selectionKey].peek()) {
        chatTerminalState$[selectionKey].set(defaultTerminalId);
      }
    }
  });

  const handleSubmitPress = withOfflineGuard(() => onSubmit(selectedGenerationOptions, selectedTerminalId));

  const handleSuggestionPress = (suggestion: string): void => {
    // NOTE: iOS doesn't fire onSelectionChange for a programmatic value, so the old cursor would land inside it.
    inputSelectionRef.current = null;
    field.onChange(suggestion);
  };

  const onGenerationOptionPress = (option: ChatGenerationOption): void => {
    updateChatSelection(selectionKey, modelId, { generationOptions: xor(selectedGenerationOptions, [option]) });
  };

  const onApplyToolIds = (toolIds: Array<string>): void => {
    updateChatSelection(selectionKey, modelId, { toolIds });
  };

  const saveTerminal = withOfflineGuard((chatId: string, id?: string) =>
    saveChatTerminal({ chatId, terminalId: id ?? null }),
  );

  const selectTerminal = (id?: string): void => {
    if (chat && isTerminalSavedWithChat(chat.id)) {
      saveTerminal(chat.id, id);
    } else if (id) {
      chatTerminalState$[selectionKey].set(id);
    } else {
      chatTerminalState$[selectionKey].delete();
    }
  };

  // NOTE: A Terminal picked by hand settles the model: its default, arriving with a fresh Terminal list, must not
  // replace the pick.
  const handleSelectTerminal = (id?: string): void => {
    terminalModelIdRef.current = terminalModelId;
    setFolderIdWithOwnTerminal(chatFolderId);
    selectTerminal(id);
  };

  const handleDictateModePress = withOfflineGuard(() => {
    void speechStreamingService.stopContentSpeaking();
    setIsDictateMode(true);
  });

  const closeDictateModeAndFocusInput = (): void => {
    shouldFocusInputRef.current = true;
    setIsDictateMode(false);
  };

  const onCompleteRecording = (text: string): void => {
    closeDictateModeAndFocusInput();

    const value = field.value ?? '';
    const result = insertTextAtSelection(value, text, inputSelectionRef.current);

    if (result.value !== value) {
      field.onChange(result.value);
    }

    inputSelectionRef.current = result.selection;
  };

  const attachPastedImages = withOfflineGuard(async (uris: Array<string>): Promise<void> => {
    for (const uri of uris) {
      try {
        onImageUploaded(await copyAndCompressImage(uri));
      } catch {
        continue;
      }
    }
  });

  const handlePaste = (payload: PasteEventPayload): void => {
    if (payload.type === 'images') {
      attachPastedImages(payload.uris);
    }
  };

  const onStopGenerationPress = (): void => {
    if (!chat) return;

    stopChatTasksMutation.mutate({ chatId: chat.id, lastMessageId: chat.chat.history.currentId });
  };

  useEffect(() => {
    if (!isDictateMode && shouldFocusInputRef.current) {
      shouldFocusInputRef.current = false;
      const selection = inputSelectionRef.current;
      inputRef.current?.focus();

      if (selection) {
        inputRef.current?.setSelection(selection.start, selection.end);
      }
    }
  }, [isDictateMode]);

  // NOTE: As on the web, the model of terminalModelId brings its default Terminal. The Terminal list can arrive after
  // the model, and a list kept from before can lack the model's Terminal, so the default waits for the request to end.
  useEffect(() => {
    if (
      !isTerminalListSettled ||
      isFolderTerminalLoading ||
      isDefaultTerminalWaiting ||
      terminalModelId === terminalModelIdRef.current
    ) {
      return;
    }

    terminalModelIdRef.current = terminalModelId;

    // NOTE: The server refuses to save another Terminal in a chat whose folder has set one; the same one needs no save.
    const shouldKeepTerminal = Boolean(chat) && (isTerminalSetByFolder || selectedTerminalId === defaultTerminalId);

    if (defaultTerminalId && !shouldKeepTerminal) {
      selectTerminal(defaultTerminalId);
    }
  }, [
    terminalModelId,
    isTerminalListSettled,
    isFolderTerminalLoading,
    isDefaultTerminalWaiting,
    defaultTerminalId,
    selectionKey,
  ]);

  return (
    <View>
      {isDictateMode ? (
        <SoundWaveRecorder
          isRecordingStarted={isDictateMode}
          onCompleteRecording={onCompleteRecording}
          onStopRecording={closeDictateModeAndFocusInput}
        />
      ) : (
        <TextInputWrapper key={inputRerenderKey} onPaste={handlePaste}>
          <AppTextInput
            ref={inputRef}
            value={field.value}
            onChangeText={field.onChange}
            onSelectionChange={(event) => {
              inputSelectionRef.current = event.nativeEvent.selection;
            }}
            onBlur={field.onBlur}
            maxHeight={300}
            editable={!isLoading}
            multiline
            scrollEnabled
            textClassName='text-md-sm sm:text-md'
            accessoryTop={
              <AttachedChatItems
                onDeleteItemPress={onDeleteItemPress}
                attachedItems={attachedItems}
                attachedImages={attachedImages}
                onDeleteImagePress={onDeleteImagePress}
                onImagePress={handleImagePress}
                fileProcessStatuses={fileProcessStatuses}
              />
            }
            accessoryBottom={
              <ChatInputBottomRow
                onSubmit={handleSubmitPress}
                isSubmitDisabled={(!isVoiceModePermitted && isInputEmpty) || isImageUploading || hasUnprocessedFile}
                onVoiceModePress={onVoiceModePress}
                isVoiceModeAvailable={isVoiceModePermitted && isInputEmpty}
                onStopGenerationPress={onStopGenerationPress}
                isResponseGenerating={isResponseGenerating}
                isMessageQueueEnabled={isMessageQueueEnabled}
                isSubmitInactive={isOfflineMode}
                isLoading={isLoading || isSubmitLoading || isMicrophonePreparing || isFolderTerminalLoading}>
                <View className='flex-row flex-1 justify-between'>
                  <View className='gap-16 flex-row shrink'>
                    <AttachmentsMenuSheet
                      onItemAttached={onItemAttached}
                      disabled={isLoading}
                      onImageUploaded={onImageUploaded}
                      isKnowledgeCollectionAttached={isKnowledgeCollectionAttached}
                      isKnowledgeFileAttached={isKnowledgeFileAttached}
                      chatId={chat?.id}
                      attachedChatIds={attachedChatIds}
                    />
                    {availableGenerationOptions.includes(ChatGenerationOption.IMAGE_GENERATION) && (
                      <SelectOptionIcon
                        disabled={isLoading}
                        iconName='generatedImage'
                        onPress={() => onGenerationOptionPress(ChatGenerationOption.IMAGE_GENERATION)}
                        isSelected={selectedGenerationOptions.includes(ChatGenerationOption.IMAGE_GENERATION)}
                      />
                    )}
                    {availableGenerationOptions.includes(ChatGenerationOption.WEB_SEARCH) && (
                      <SelectOptionIcon
                        disabled={isLoading}
                        iconName='web'
                        onPress={() => onGenerationOptionPress(ChatGenerationOption.WEB_SEARCH)}
                        isSelected={selectedGenerationOptions.includes(ChatGenerationOption.WEB_SEARCH)}
                      />
                    )}
                    {availableTerminals.length > 0 && (
                      <TerminalButton
                        disabled={isLoading || isTerminalChoiceLocked}
                        terminals={availableTerminals}
                        selectedTerminal={selectedTerminal}
                        onSelectTerminal={handleSelectTerminal}
                      />
                    )}
                    <ChatSettingsSheet
                      disabled={isLoading}
                      tools={tools ?? []}
                      selectedToolIds={selectedToolIds}
                      onApplyToolIds={onApplyToolIds}
                      terminals={availableTerminals}
                      selectedTerminal={selectedTerminal}
                      onSelectTerminal={handleSelectTerminal}
                      isTerminalLocked={isTerminalChoiceLocked}
                      isTerminalSetByFolder={isTerminalSetByFolder}
                      chat={chat}
                      model={model}
                      isToolPermissionsEnabled={config?.features.enableToolPermissions}
                    />
                  </View>
                  {isDictationPermitted && (
                    <IconButton
                      disabled={isLoading}
                      isInactive={isOfflineMode}
                      iconName='microphone'
                      className='p-0 me-16'
                      onPress={handleDictateModePress}
                    />
                  )}
                </View>
              </ChatInputBottomRow>
            }
            {...restProps}
          />
        </TextInputWrapper>
      )}
      {/* NOTE: A suggestion replaces the whole value, so the list stays hidden while dictation inserts into it. */}
      {isSuggestionShown && !isDictateMode && (
        <SuggestionsList
          onPress={handleSuggestionPress}
          searchText={field.value}
          containerClassName='mt-12' />
      )}
      <ImagePreviewModal
        initialIndex={selectedImageIndex}
        images={imagesForPreview}
        visible={isPreviewVisible}
        onClosePress={handleCloseImagePress}
      />
    </View>
  );
}
