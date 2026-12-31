import { useSelector } from '@legendapp/state/react';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import dayjs from 'dayjs';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { delay } from 'lodash-es';
import React, { Fragment, ReactElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { EditMessageInput } from '@open-webui-react-native/mobile/chat/features/edit-message-input';
import { FormChatInput, FormChatInputSchema } from '@open-webui-react-native/mobile/chat/features/form-chat-input';
import { SuggestChangeInput } from '@open-webui-react-native/mobile/chat/features/suggest-change-input';
import { useEditMessage } from '@open-webui-react-native/mobile/chat/features/use-edit-message';
import { useSendMessage } from '@open-webui-react-native/mobile/chat/features/use-send-message';
import { useSuggestChange } from '@open-webui-react-native/mobile/chat/features/use-suggest-change';
import { voiceModeState$ } from '@open-webui-react-native/mobile/chat/features/voice-mode-modal';
import { speechStreamingService } from '@open-webui-react-native/mobile/shared/data-access/speech-streaming-service';
import { useInAppPurchasesContext } from '@open-webui-react-native/mobile/shared/features/in-app-purchases-provider';
import { useAttachedFiles } from '@open-webui-react-native/mobile/shared/features/use-attached-files';
import { cn } from '@open-webui-react-native/mobile/shared/ui/styles';
import {
  AppKeyboardStickyView,
  AppSpinner,
  AppText,
  ListEmptyComponent,
  View,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { FormValues } from '@open-webui-react-native/mobile/shared/utils/form';
import {
  authApi,
  chatApi,
  ChatGenerationOption,
  chatQueriesKeys,
  chatQueueState$,
  chatSelectionState$,
  chatTerminalState$,
  foldersApi,
  leaveElicitationChat,
  createMessagesList,
  getChatSelectionForModel,
  getPendingToolCall,
  isFeaturePermitted,
  isTemporaryChatId,
  isTerminalSavedWithChat,
  setElicitationChatOnScreen,
  terminalsApi,
  usersApi,
} from '@open-webui-react-native/shared/data-access/api';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import { Role } from '@open-webui-react-native/shared/data-access/common';
import { useSubscribeToQueryCache } from '@open-webui-react-native/shared/data-access/query-client';
import { webSocketConfig, webSocketState$ } from '@open-webui-react-native/shared/data-access/websocket';
import { FeatureID, isFeatureEnabled } from '@open-webui-react-native/shared/utils/feature-flag';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { useAppStateChange } from '@open-webui-react-native/shared/utils/use-app-state-change';
import { ElicitationSheet } from './components/elicitation-sheet';
import { ActiveInputMode } from './enums';
import { patchNewChat, requestFeedback } from './utils';

const LazyChatMessagesList = React.lazy(() => import('./components/messages-list/component'));

interface ChatProps {
  chatId: string;
  resetToChatsList: () => void;
  selectedModelId?: string;
  pickedModelId?: string;
  isNewChat?: boolean;
}

export function Chat({ chatId, selectedModelId, pickedModelId, isNewChat, resetToChatsList }: ChatProps): ReactElement {
  const translate = useTranslation('CHAT.CHAT');
  const translateRegeneratePrompt = useTranslation('CHAT.AI_MESSAGE_ACTIONS.REGENERATE_MESSAGE_ACTION_SHEET');
  const { handleNewChatReplyFinished, openSupportSheet } = useInAppPurchasesContext();

  const [isInputFocusing, setIsInputFocusing] = useState(false); //NOTE: Needs to avoid ChatBottomButton jumping when auto-scrolling after focus

  const isFocused = useIsFocused();
  const speakingMessageId = useSelector(speechStreamingService.speakingMessageId$);
  const isSocketConnected = useSelector(webSocketState$.isSocketConnected);
  const isOfflineMode = useSelector(appState$.isOfflineMode);
  const isVoiceModeVisible = useSelector(voiceModeState$.isVisible);
  const chatQueue$ = chatQueueState$[chatId];
  const queuedMessages = useSelector(() => chatQueue$.get());
  const { data: userSettings } = usersApi.useGetUserSettings();
  const isMessageQueueEnabled = userSettings?.ui.enableMessageQueue ?? true;

  const [isMessagesListLoaded, setIsMessagesListLoaded] = useState(false);
  const [isChatVisible, setIsChatVisible] = useState(false);
  const [activeInputMode, setActiveInputMode] = useState<ActiveInputMode | null>(null);
  const [inputRerenderKey, setInputRerenderKey] = useState(0);

  const isTemporaryChat = isTemporaryChatId(chatId);

  const {
    attachedItems,
    attachedImages,
    handleImageUploaded,
    handleDeleteImage,
    handleItemAttached,
    handleDeleteItem,
    resetAttachments,
  } = useAttachedFiles({ shouldUploadImages: !isTemporaryChat });
  // NOTE: Temporary chats are never persisted, so there's nothing to fetch — read the client-seeded cache only.
  const {
    data: chat,
    refetch,
    isLoading,
    isRefetching,
    isFetchedAfterMount,
    isSuccess,
    fetchStatus,
  } = chatApi.useGet(chatId, { enabled: !isTemporaryChat });
  const { folderTerminal, isLoading: isFolderTerminalLoading } = foldersApi.useGetFolderTerminal(chat?.folderId);
  const { isFetching: isTerminalListFetching, isFetchedAfterMount: isTerminalListFetchedAfterMount } =
    terminalsApi.useGetTerminals({ enabled: isFeatureEnabled(FeatureID.TERMINAL) });
  const { data: profile } = authApi.useGetProfile();
  const { sendMessage, isLoading: isSending } = useSendMessage({ chatData: chat });

  // NOTE: Only the owner may post into a chat: the backend rejects a completion in somebody else's
  // chat with a 404 no matter what the shared folder grants, so a chat opened from a folder shared
  // with the user is read-only for them — the web client replaces its composer the same way.
  const isReadonly = Boolean(chat?.userId && profile && chat.userId !== profile.id);
  const canDeleteMessages = !isReadonly && isFeaturePermitted('chat', 'deleteMessage', true);
  const {
    editingMessageId,
    startEditing,
    cancelEditing,
    control: editMessageControl,
    saveMessage,
    sendEditedMessage,
  } = useEditMessage({ chat, modelId: selectedModelId });

  const {
    suggestingMessageId,
    startSuggesting,
    cancelSuggesting,
    control: suggestMessageControl,
    submitSuggestion,
    regenerateWithSuggestion,
  } = useSuggestChange({ chat, modelId: selectedModelId });

  const history = chat?.chat.history;
  const messages = useMemo(() => (history ? createMessagesList(history, history.currentId) : []), [history]);
  const currentMessage = history?.messages[history.currentId];
  // NOTE: Two states keep `done: false` while nothing is actually being generated, and both hang the
  // spinner, the Stop button and the composer unless excluded here: a turn paused on tool approval
  // (the backend is waiting for the user), and a failed turn — the backend persists the error on the
  // message but never sets `done`, so reopening the chat brings the stuck state right back.
  const pendingToolCall = getPendingToolCall(currentMessage);
  const isAwaitingToolApproval = Boolean(pendingToolCall);

  const hasFailed = Boolean(currentMessage?.error?.content);
  const isAssistantMessage = currentMessage?.role === Role.ASSISTANT;
  // NOTE: Offline the stream is gone, so a turn in progress counts as interrupted: no spinner, no Stop.
  const isResponseGenerating =
    isAssistantMessage && !currentMessage.done && !isAwaitingToolApproval && !hasFailed && !isOfflineMode;

  // NOTE: With message queueing enabled, a generating response no longer force-disables the text input —
  // the user can keep typing and submit the next message immediately (queued via `queuedMessages`). The
  // Stop button (isResponseGenerating prop below) still renders regardless, alongside the send button.
  const isComposerBlockedByGeneration = isResponseGenerating && !isMessageQueueEnabled;
  // NOTE: As on the web, the Terminal is not switched in the middle of a reply: it is locked until the reply is done
  // or fails, except while the model asks the person a question (`ask_user`).
  const isTerminalLocked = isAssistantMessage && !currentMessage.done && !hasFailed && !pendingToolCall?.isAskUser;

  const firstMessageGeneratedRef = useRef(false);

  // NOTE: The first message already carries the chat's Terminal, so the chat opens once its folder and, for a chat with
  // a Terminal, the Terminal list are read.
  const hasTerminal = Boolean(chat?.chat.terminalId || folderTerminal);
  const isChatTerminalLoading =
    isFolderTerminalLoading || (hasTerminal && isTerminalListFetching && !isTerminalListFetchedAfterMount);
  // NOTE: Only the first fetch after mount hides the chat; foreground refetches update it in place.
  const shouldHideContent =
    isLoading || (isRefetching && !isFetchedAfterMount) || isChatTerminalLoading || !isMessagesListLoaded;
  // NOTE: A paused query has missed the local database and waits for the network.
  const isUnavailableOffline = isOfflineMode && !chat && fetchStatus === 'paused';

  useSubscribeToQueryCache({
    eventType: 'removed',
    queryKey: chatQueriesKeys.get(chatId).queryKey,
    onQueryChange: resetToChatsList,
  });

  useAppStateChange({
    onChange: (lastStatusChangeTimeStamp) => {
      if (
        !isTemporaryChat &&
        lastStatusChangeTimeStamp &&
        dayjs().diff(lastStatusChangeTimeStamp) > webSocketConfig.pingTimeout
      ) {
        refetch();
      }
    },
  });

  // NOTE: Voice mode speaks over this screen and stops itself
  useAppStateChange({
    status: 'background',
    onChange: () => {
      if (speechStreamingService.speakingMessageId$.peek()) {
        void speechStreamingService.stopContentSpeaking();
      }
    },
  });

  // NOTE: As on the web, leaving the chat cancels its questions; on focus, since pushed screens keep it mounted.
  useFocusEffect(
    useCallback(() => {
      setElicitationChatOnScreen(chatId);

      return () => leaveElicitationChat(chatId);
    }, [chatId]),
  );

  // NOTE: Pushed screens keep the chat mounted, so reading aloud stops on blur too
  useFocusEffect(useCallback(() => () => void speechStreamingService.stopContentSpeaking(), [chatId]));

  // NOTE: A Terminal the server does not keep with the chat lasts while the chat is open (unmount, not blur: a pushed
  // screen keeps it open). A pick being saved stays for a quick return, `useSaveChatTerminal` clears it.
  useEffect(
    () => () => {
      if (!isTerminalSavedWithChat(chatId)) {
        chatTerminalState$[chatId].delete();
      }
    },
    [chatId],
  );

  const { control, handleSubmit, reset } = useForm<FormValues<FormChatInputSchema>>({
    defaultValues: {
      inputValue: '',
    },
  });

  const handleChatMessagesListLayout = (): void => {
    setIsMessagesListLoaded(true);
  };

  const handleInputFocus = (): void => {
    setIsInputFocusing(true);
    delay(() => {
      setIsInputFocusing(false);
    }, 1000);
  };

  const handleStartEditing = (messageId: string, content: string): void => {
    if (activeInputMode === ActiveInputMode.SUGGEST) cancelSuggesting();

    startEditing(messageId, content);
    setActiveInputMode(ActiveInputMode.EDIT);
  };

  const handleStartSuggesting = (messageId: string): void => {
    if (activeInputMode === ActiveInputMode.EDIT) cancelEditing();

    startSuggesting(messageId);
    setActiveInputMode(ActiveInputMode.SUGGEST);
  };

  const cancelEditingWrapper = (): void => {
    cancelEditing();
    setActiveInputMode(null);
  };

  const cancelSuggestingWrapper = (): void => {
    cancelSuggesting();
    setActiveInputMode(null);
  };

  const handleQuickSuggestion = (messageId: string, message: string): void => {
    // NOTE: Quick suggestions should not open the suggest input, they should immediately trigger regeneration
    void regenerateWithSuggestion(messageId, message);
  };

  const handleTryAgain = (messageId: string): void => {
    handleQuickSuggestion(messageId, '');
  };

  const handleAddDetails = (messageId: string): void => {
    handleQuickSuggestion(messageId, translateRegeneratePrompt('TEXT_ADD_DETAILS'));
  };

  const handleMoreConcise = (messageId: string): void => {
    handleQuickSuggestion(messageId, translateRegeneratePrompt('TEXT_MORE_CONCISE'));
  };

  const onSubmit = (options: Array<ChatGenerationOption>, terminalId?: string): Promise<void> =>
    handleSubmit(({ inputValue }: FormValues<FormChatInputSchema>): void => {
      if (!selectedModelId) {
        return ToastService.showError(translate('TEXT_MODEL_NOT_SELECTED'));
      }

      if (isResponseGenerating && isMessageQueueEnabled) {
        const selection = getChatSelectionForModel(chatSelectionState$[chatId].peek(), selectedModelId);

        // NOTE: Snapshot attachments now — they're cleared by resetAttachments() below and must not
        // be re-read live when this queued message is flushed later.
        chatQueue$.set((queue) => [
          ...(queue ?? []),
          {
            inputValue,
            modelId: selectedModelId,
            toolIds: selection.toolIds,
            terminalId,
            options,
            attachedItems: attachedItems.get(),
            attachedImages: attachedImages.get(),
          },
        ]);
        ToastService.show(translate('TEXT_MESSAGE_QUEUED'));
      } else {
        sendMessage(inputValue, selectedModelId, options, attachedItems.get(), attachedImages.get());
      }

      reset();
      resetAttachments();
      // NOTE: Forces input rerender to reset it to its initial height after submit
      setInputRerenderKey((key) => key + 1);
    })();

  const handleFollowUpPress = (text: string): void => {
    if (!selectedModelId) {
      return ToastService.showError(translate('TEXT_MODEL_NOT_SELECTED'));
    }

    cancelEditing();
    cancelSuggesting();
    setActiveInputMode(null);

    sendMessage(text, selectedModelId);
  };

  useEffect(() => {
    const id = requestIdleCallback(() => {
      delay(() => {
        setIsChatVisible(true);
      }, 150);
    });

    return () => cancelIdleCallback(id);
  }, []);

  useEffect(() => {
    if (isNewChat && isSuccess) {
      patchNewChat(chatId);
    }
  }, [isNewChat, isSuccess, chatId]);

  useEffect(() => {
    if (
      !isFocused ||
      isRefetching ||
      isResponseGenerating ||
      isAwaitingToolApproval ||
      !isSocketConnected ||
      isOfflineMode ||
      isSending ||
      !selectedModelId ||
      !chat ||
      !queuedMessages?.length
    ) {
      return;
    }

    const [queuedMessage, ...remainingQueuedMessages] = queuedMessages;

    // NOTE: One message per reply: sendMessage patches an unfinished assistant placeholder, so
    // isResponseGenerating turns true again and the rest wait for this reply to finish.
    sendMessage(
      queuedMessage.inputValue,
      queuedMessage.modelId,
      queuedMessage.options,
      queuedMessage.attachedItems,
      queuedMessage.attachedImages,
      true,
      queuedMessage.toolIds,
      queuedMessage.terminalId,
    );
    chatQueue$.set(remainingQueuedMessages);
  }, [
    isFocused,
    isRefetching,
    isResponseGenerating,
    isAwaitingToolApproval,
    isSocketConnected,
    isOfflineMode,
    isSending,
    queuedMessages,
    selectedModelId,
    chat,
    sendMessage,
    chatQueue$,
  ]);

  // NOTE: Deleting, regenerating or switching a branch removes the message being read
  useEffect(() => {
    if (isFocused && speakingMessageId && !messages.some(({ id }) => id === speakingMessageId)) {
      void speechStreamingService.stopContentSpeaking();
    }
  }, [isFocused, speakingMessageId, messages]);

  // NOTE: A failed reply also ends with `done`, but it must not count as the new chat here:
  // asking for support (or a store review) right after an error, and spending the one showing
  // on it, is the wrong moment. A successful retry in this chat still reports, once.
  useEffect(() => {
    if (isNewChat && !firstMessageGeneratedRef.current && isAssistantMessage && currentMessage.done && !hasFailed) {
      firstMessageGeneratedRef.current = true;
      requestFeedback(chatId, openSupportSheet);
      handleNewChatReplyFinished(chatId);
    }
  }, [isNewChat, chatId, currentMessage?.done, isAssistantMessage, hasFailed, handleNewChatReplyFinished, openSupportSheet]);

  return (
    <Fragment>
      {(shouldHideContent || isUnavailableOffline) && (
        <View className='absolute w-full h-full z-50 bg-background-primary items-center justify-center'>
          {isUnavailableOffline ? (
            <ListEmptyComponent description={translate('TEXT_NOT_AVAILABLE_OFFLINE')} />
          ) : (
            <AppSpinner />
          )}
        </View>
      )}
      {/* NOTE: Needs hide heavy component until navigation transition is finished, otherwise it slows down the navigation */}

      {isChatVisible && (
        <React.Suspense fallback={null}>
          <LazyChatMessagesList
            onEditPress={handleStartEditing}
            onSuggestPress={handleStartSuggesting}
            onTryAgain={handleTryAgain}
            onAddDetails={handleAddDetails}
            onMoreConcise={handleMoreConcise}
            chatId={chatId}
            isInputFocusing={isInputFocusing}
            messages={messages}
            history={history}
            onLayout={handleChatMessagesListLayout}
            isMessagesListLoaded={isMessagesListLoaded}
            editingMessageId={editingMessageId}
            onFollowUpPress={handleFollowUpPress}
            isResponseGenerating={isResponseGenerating}
            canDeleteMessages={canDeleteMessages}
          />
        </React.Suspense>
      )}
      <AppKeyboardStickyView className='bg-background-primary-transparent'>
        <View className={cn('pt-8 px-16', shouldHideContent && 'opacity-0')}>
          {isReadonly ? (
            <View className='pb-16 pt-8'>
              <AppText className='text-sm-sm sm:text-sm text-text-secondary text-center'>
                {translate('TEXT_READ_ONLY')}
              </AppText>
            </View>
          ) : activeInputMode === ActiveInputMode.EDIT && editingMessageId ? (
            <EditMessageInput
              control={editMessageControl}
              name='editMessageInputValue'
              autoFocus={true}
              onSave={saveMessage}
              onCancel={cancelEditingWrapper}
              onSend={sendEditedMessage}
              isAiMessage={history?.messages[editingMessageId]?.role === Role.ASSISTANT}
            />
          ) : activeInputMode === ActiveInputMode.SUGGEST && suggestingMessageId ? (
            <SuggestChangeInput
              control={suggestMessageControl}
              name='suggestionInputValue'
              autoFocus
              onCancel={cancelSuggestingWrapper}
              onSend={submitSuggestion}
            />
          ) : (
            <FormChatInput
              placeholder={translate('TEXT_INPUT_PLACEHOLDER')}
              control={control}
              onFocus={handleInputFocus}
              name='inputValue'
              onSubmit={onSubmit}
              // NOTE: Offline the socket is down by design: the composer stays editable and FormChatInput blocks sending.
              isLoading={isSending || (!isSocketConnected && !isOfflineMode) || isComposerBlockedByGeneration}
              attachedItems={attachedItems}
              onItemAttached={handleItemAttached}
              onDeleteItemPress={handleDeleteItem}
              attachedImages={attachedImages}
              onImageUploaded={handleImageUploaded}
              onDeleteImagePress={handleDeleteImage}
              modelId={selectedModelId}
              pickedModelId={pickedModelId}
              isResponseGenerating={isResponseGenerating}
              isMessageQueueEnabled={isMessageQueueEnabled}
              isTerminalLocked={isTerminalLocked}
              inputRerenderKey={inputRerenderKey}
              chat={chat}
            />
          )}
        </View>
      </AppKeyboardStickyView>
      {/* NOTE: Voice mode covers the screen and shows the question in its own sheet. */}
      {!isVoiceModeVisible && <ElicitationSheet chatId={chatId} />}
    </Fragment>
  );
}
