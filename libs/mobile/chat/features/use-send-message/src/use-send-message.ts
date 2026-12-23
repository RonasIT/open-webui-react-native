import { useCallback } from 'react';

import {
  ChatGenerationOption,
  ChatResponse,
  chatApi,
  chatQueriesKeys,
  chatServiceConfig,
  createMessagesList,
  isTemporaryChatId,
  patchChatQueryData,
  prepareCompleteChatPayload,
  prepareSendMessagePayload,
} from '@open-webui-react-native/shared/data-access/api';
import { AttachedListItem, ImageData } from '@open-webui-react-native/shared/data-access/common';
import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { socketService } from '@open-webui-react-native/shared/data-access/websocket';

interface UseSendMessageArgs {
  chatData?: ChatResponse;
}

export function useSendMessage({ chatData }: UseSendMessageArgs): typeof result {
  const mutationKey = chatServiceConfig.getSendMessageMutationKey(chatData?.id);

  const { mutate: completeChat, isPending: isChatCompleting } = chatApi.useCompleteChat({ mutationKey });

  const { mutateAsync: updateChat, isPending: isChatUpdating } = chatApi.useUpdate({
    mutationKey,
    onMutate: (data) => {
      patchChatQueryData(data.id, data);
    },
  });

  const sendMessage = useCallback(
    async (
      prompt: string,
      model: string,
      generationOptions?: Array<ChatGenerationOption>,
      attachedItems?: Array<AttachedListItem>,
      attachedImages?: Array<ImageData>,
      isGenerationOptionsSnapshot = false,
    ): Promise<void> => {
      if (!chatData) {
        return;
      }

      const payload = prepareSendMessagePayload({
        prompt,
        chatData,
        model,
        attachedItems,
        attachedImages,
      });

      const chatId = chatData.id;
      const history = payload.chat!.history;

      if (isTemporaryChatId(chatId)) {
        patchChatQueryData(chatId, payload);
      } else {
        const queryKey = chatQueriesKeys.get(chatId).queryKey;
        const chatQuery = queryClient.getQueryCache().find({ queryKey });

        // NOTE: A per-call onSuccess is skipped if the person leaves the chat during the save.
        try {
          await updateChat(payload);
        } catch {
          // NOTE: The API client reports the failed save. Do not start a reply for it.
          return;
        }

        // NOTE: Signing out removes the original query, even if another account opens the same chat.
        if (!chatQuery || queryClient.getQueryCache().find({ queryKey }) !== chatQuery) {
          return;
        }
      }

      completeChat(
        prepareCompleteChatPayload({
          chatId,
          messageId: history.currentId,
          messages: createMessagesList(history, history.currentId),
          sessionId: socketService.socketSessionId,
          model,
          generationOptions,
          isGenerationOptionsSnapshot,
        }),
      );
    },
    [chatData, updateChat, completeChat],
  );

  const result = {
    sendMessage,
    isLoading: isChatCompleting || isChatUpdating,
  };

  return result;
}
