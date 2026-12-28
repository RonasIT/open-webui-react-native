import { useSelector } from '@legendapp/state/react';
import { useNetInfo } from '@react-native-community/netinfo';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { useIsFocused, useLocalSearchParams } from 'expo-router';
import { ReactElement, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  FormChatInput,
  FormChatInputSchema,
  prepareOriginalImage,
} from '@open-webui-react-native/mobile/chat/features/form-chat-input';
import { useCreateNewChat } from '@open-webui-react-native/mobile/chat/features/use-create-new-chat';
import {
  clearIncomingSharedImages,
  pendingSharedImagesState$,
  useAttachedFiles,
} from '@open-webui-react-native/mobile/shared/features/use-attached-files';
import { useSetSelectedModel } from '@open-webui-react-native/mobile/shared/features/use-set-selected-model';
import { AppText, Icon, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { FormValues } from '@open-webui-react-native/mobile/shared/utils/form';
import {
  ChatGenerationOption,
  chatSelectionState$,
  chatTerminalState$,
  isTemporaryChatEnforced,
  MockFolderItemIds,
  NEW_CHAT_SELECTION_KEY,
  usersApi,
} from '@open-webui-react-native/shared/data-access/api';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import { webSocketState$ } from '@open-webui-react-native/shared/data-access/websocket';
import { showOfflineToast } from '@open-webui-react-native/shared/features/network';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { SearchFolderView, SearchModelView } from './components';

interface CreateChatProps {
  onChatCreated: (id: string) => void;
  onCreateFolderPress: () => void;
  createFolderModalComponent: ReactElement;
}

export function CreateChat({
  onChatCreated,
  onCreateFolderPress,
  createFolderModalComponent,
}: CreateChatProps): ReactElement {
  const translate = useTranslation('CHAT.CREATE_CHAT');
  const translateChatScreen = useTranslation('CHAT.CHAT_SCREEN');
  const translateAttachedFiles = useTranslation('SHARED.USE_ATTACHED_FILES');
  const isFocused = useIsFocused();
  const { isConnected } = useNetInfo();
  const { folderId: existedFolderId } = useLocalSearchParams();
  const isSocketConnected = useSelector(webSocketState$.isSocketConnected);
  const isOfflineMode = useSelector(appState$.isOfflineMode);

  const { data: userSettings } = usersApi.useGetUserSettings();
  const isTemporaryChat = isTemporaryChatEnforced() || (userSettings?.ui.temporaryChatByDefault ?? false);

  const {
    attachedItems,
    attachedImages,
    handleDeleteImage,
    handleImageUploaded,
    handleItemAttached,
    handleDeleteItem,
    resetAttachments,
  } = useAttachedFiles({ shouldUploadImages: !isTemporaryChat });

  // NOTE: The screen stays mounted under the created chat; a remounted input picks the model's default Terminal again.
  const [chatInputKey, setChatInputKey] = useState(0);

  const pendingSharedImages = useSelector(pendingSharedImagesState$);

  // NOTE: A buried new chat (one under the chat it created) must not eat a share meant for the
  // new chat pushed on top, so only the focused composer attaches. Shared photos are prepared
  // and cleared together: clearing drops the copies the system keeps, and offline they are
  // dropped with the same toast as a pasted image, so reopening cannot attach them twice.
  useEffect(() => {
    // NOTE: NetInfo reports `null` until the first reading; treating that as online would upload a
    // cold-start share while the phone is already offline, then clear the files so a retry cannot attach them.
    if (!isFocused || pendingSharedImages.length === 0 || isConnected === null) {
      return;
    }

    // NOTE: Legend's selector types array items as `string | undefined`; the writer only stores URIs.
    const sharedImageUris = pendingSharedImages.flatMap((uri) => (uri ? [uri] : []));
    pendingSharedImagesState$.set([]);

    const attachSharedImages = async (): Promise<void> => {
      const clearIfNoNewerShare = (): void => {
        if (pendingSharedImagesState$.get().length === 0) {
          clearIncomingSharedImages();
        }
      };

      if (appState$.isOfflineMode.get()) {
        showOfflineToast();
        clearIfNoNewerShare();

        return;
      }

      for (const uri of sharedImageUris) {
        try {
          await handleImageUploaded(await prepareOriginalImage(uri));
        } catch {
          ToastService.showError(translateAttachedFiles('TEXT_IMAGE_UPLOAD_FAILED'));
        }
      }

      clearIfNoNewerShare();
    };

    void attachSharedImages();
  }, [pendingSharedImages, handleImageUploaded, isFocused, translateAttachedFiles, isConnected]);

  const handleChatCreated = (id: string): void => {
    reset();
    resetAttachments();
    setChatInputKey((key) => key + 1);
    onChatCreated(id);
  };

  const { startChatCreation, isLoading: isCreating } = useCreateNewChat({ onSuccess: handleChatCreated });

  const { modelId, onSelectModel } = useSetSelectedModel();
  const [folderId, setFolderId] = useState<string | undefined>();

  const { control, handleSubmit, reset } = useForm<FormValues<FormChatInputSchema>>({
    defaultValues: {
      inputValue: '',
    },
  });

  // NOTE: "No folder" is a placeholder item of the picker, not a folder on the server: sending its id
  // as folder_id makes the server answer 404 and the chat is not created.
  const handleSelectFolder = (id: string): void => {
    setFolderId(id === MockFolderItemIds.NO_FOLDER_ID ? undefined : id);
  };

  const onSubmit = (options: Array<ChatGenerationOption>): Promise<void> =>
    handleSubmit(({ inputValue }: FormValues<FormChatInputSchema>): void => {
      if (!modelId) {
        return ToastService.showError(translate('TEXT_MODEL_NOT_SELECTED'));
      }

      startChatCreation(inputValue, modelId, options, attachedItems.get(), attachedImages.get(), folderId);
    })();

  // NOTE: As in the web interface, a new chat starts from the model defaults: a selection left by
  // an earlier draft that was never sent must not carry over.
  useEffect(() => {
    chatSelectionState$[NEW_CHAT_SELECTION_KEY].delete();
    chatTerminalState$[NEW_CHAT_SELECTION_KEY].delete();
  }, []);

  useEffect(() => {
    if (existedFolderId) {
      setFolderId(existedFolderId as string);
    }
  }, [existedFolderId]);

  return (
    <View testID='chat-create' className='flex-1 bg-background-primary pt-[60px] pb-44'>
      <SearchFolderView
        selectedItemId={folderId}
        onSelectItem={handleSelectFolder}
        onCreateFolderPress={onCreateFolderPress}
        modalComponent={createFolderModalComponent}
        disabled={!!existedFolderId}
      />
      {isTemporaryChat && (
        <View className='flex-row items-center justify-center gap-4 pb-8'>
          <Icon name='eyeClosed' className='size-8 shrink-0 color-text-secondary' />
          <AppText className='text-xs-sm sm:text-xs text-text-secondary'>
            {translateChatScreen('TEXT_TEMPORARY_CHAT')}
          </AppText>
        </View>
      )}
      <SearchModelView selectedItemId={modelId} onSelectItem={onSelectModel} />
      <FormChatInput
        key={chatInputKey}
        placeholder={translate('TEXT_PLACEHOLDER')}
        control={control}
        name='inputValue'
        onSubmit={onSubmit}
        // NOTE: Offline the socket is down by design: the composer stays editable and FormChatInput blocks sending.
        isLoading={isCreating || (!isSocketConnected && !isOfflineMode)}
        isSuggestionShown={true}
        attachedItems={attachedItems}
        onItemAttached={handleItemAttached}
        onDeleteItemPress={handleDeleteItem}
        attachedImages={attachedImages}
        onImageUploaded={handleImageUploaded}
        onDeleteImagePress={handleDeleteImage}
        onChatCreated={onChatCreated}
        modelId={modelId}
      />
    </View>
  );
}
