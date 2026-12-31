import dayjs from 'dayjs';
import {
  Chat,
  chatApi,
  ChatGenerationOption,
  chatQueriesKeys,
  chatQueueState$,
  ChatResponse,
  chatSelectionState$,
  chatSystemPromptState$,
  chatTerminalState$,
  createMessagesList,
  createTemporaryChatId,
  isTemporaryChatEnforced,
  isTerminalSavedWithChat,
  NEW_CHAT_SELECTION_KEY,
  NEW_CHAT_SYSTEM_PROMPT_KEY,
  setElicitationChatOnScreen,
  patchChatList,
  prepareCompleteChatPayload,
  prepareCreateChatPayload,
  usersApi,
} from '@open-webui-react-native/shared/data-access/api';
import { AttachedListItem, ImageData } from '@open-webui-react-native/shared/data-access/common';
import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { socketService } from '@open-webui-react-native/shared/data-access/websocket';

interface UseCreateNewChatArgs {
  onSuccess: (id: string) => void;
}

export function useCreateNewChat({ onSuccess }: UseCreateNewChatArgs): typeof result {
  const socketSessionId = socketService.socketSessionId;

  const { mutate: completeChat, isPending: isChatCompleting } = chatApi.useCompleteChat();

  const { mutate: createNewChat, isPending: isChatCreating } = chatApi.useCreateNewChat();

  const { data: userSettings } = usersApi.useGetUserSettings();

  const startChatCreation = (
    prompt: string,
    model: string,
    generationOptions?: Array<ChatGenerationOption>,
    attachedItems?: Array<AttachedListItem>,
    attachedImages?: Array<ImageData>,
    folderId?: string,
    // NOTE: Voice mode does not know the chat input's selection, so its chat takes the Terminal waiting for a new chat.
    terminalId = chatTerminalState$[NEW_CHAT_SELECTION_KEY].peek(),
  ): void => {
    const payload = prepareCreateChatPayload({
      prompt,
      model,
      attachedItems,
      attachedImages,
      folderId,
      systemPrompt: chatSystemPromptState$[NEW_CHAT_SYSTEM_PROMPT_KEY].peek(),
      terminalId,
    });

    // NOTE: The tools, generation options and Terminal picked before the chat existed wait under a placeholder key.
    // Move them onto the real id before the first request: it reads the selection by that id, as every later one does.
    const adoptNewChat = (chatId: string): void => {
      const pendingSelection = chatSelectionState$[NEW_CHAT_SELECTION_KEY].peek();

      if (pendingSelection) {
        chatSelectionState$[chatId].set(pendingSelection);
        chatSelectionState$[NEW_CHAT_SELECTION_KEY].delete();
      }

      if (terminalId && !isTerminalSavedWithChat(chatId)) {
        chatTerminalState$[chatId].set(terminalId);
      }

      chatTerminalState$[NEW_CHAT_SELECTION_KEY].delete();

      // NOTE: The reply's questions can arrive before the chat screen takes focus and marks itself open.
      setElicitationChatOnScreen(chatId);
    };

    // NOTE: The system prompt (if any) is already baked into `payload.chat.params.system` above —
    // it only needs clearing here so a later chat created from this same screen doesn't inherit it.
    const clearPendingSystemPrompt = (): void => {
      if (chatSystemPromptState$[NEW_CHAT_SYSTEM_PROMPT_KEY].peek()) {
        chatSystemPromptState$[NEW_CHAT_SYSTEM_PROMPT_KEY].delete();
      }
    };

    // NOTE: Temporary chats are never persisted (no POST /chats/new, no chat-list entry) — they only
    // exist client-side for this session. When the server enforces them, POST /chats/new returns 403.
    if (isTemporaryChatEnforced() || userSettings?.ui.temporaryChatByDefault) {
      const id = createTemporaryChatId(socketSessionId);
      const chatResponse = new ChatResponse({
        id,
        title: payload.chat.title,
        chat: new Chat({ ...payload.chat, id }),
        createdAt: dayjs(),
        updatedAt: dayjs(),
        archived: false,
        pinned: false,
        meta: {},
      });

      // NOTE: A new temporary conversation can reuse the previous one's socket-based id.
      chatQueueState$[id].delete();
      queryClient.setQueryData<ChatResponse>(chatQueriesKeys.get(id).queryKey, chatResponse);
      adoptNewChat(id);
      clearPendingSystemPrompt();
      onSuccess?.(id);

      completeChat(
        prepareCompleteChatPayload({
          chatId: id,
          messageId: chatResponse.chat.history.currentId,
          messages: createMessagesList(chatResponse.chat.history, chatResponse.chat.history.currentId),
          sessionId: socketSessionId,
          model,
          generationOptions,
        }),
      );

      return;
    }

    createNewChat(payload, {
      onSuccess: (data) => {
        // NOTE: Seed get-chat cache so socket streaming and VoiceMode can track the assistant reply
        const assistantMessage = data.chat.history.messages[data.chat.history.currentId];

        if (assistantMessage) {
          assistantMessage.done = false;
        }

        queryClient.setQueryData<ChatResponse>(chatQueriesKeys.get(data.id).queryKey, data);

        adoptNewChat(data.id);
        clearPendingSystemPrompt();
        onSuccess?.(data.id);
        patchChatList({
          id: data.id,
          title: data.title,
          updatedAt: dayjs(),
          createdAt: data.createdAt,
          folderId: data.folderId,
        });

        const completePayload = prepareCompleteChatPayload({
          chatId: data.id,
          messageId: payload.chat.history.currentId,
          messages: createMessagesList(payload.chat.history, payload.chat.history.currentId),
          sessionId: socketSessionId,
          model,
          generationOptions,
        });

        completeChat(completePayload);
      },
    });
  };

  const result = {
    startChatCreation,
    isLoading: isChatCreating || isChatCompleting,
  };

  return result;
}
