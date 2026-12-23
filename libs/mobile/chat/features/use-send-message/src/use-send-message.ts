import { EntityPartial } from '@ronas-it/rtkq-entity-api';
import { useCallback } from 'react';
import {
  ChatGenerationOption,
  ChatResponse,
  chatApi,
  createMessagesList,
  isTemporaryChatId,
  patchChatQueryData,
  prepareCompleteChatPayload,
  prepareSendMessagePayload,
} from '@open-webui-react-native/shared/data-access/api';
import { AttachedListItem, ImageData } from '@open-webui-react-native/shared/data-access/common';
import { socketService } from '@open-webui-react-native/shared/data-access/websocket';

interface UseSendMessageArgs {
  chatData?: ChatResponse;
  terminalId?: string;
}

export function useSendMessage({ chatData, terminalId }: UseSendMessageArgs): typeof result {
  const socketSessionId = socketService.socketSessionId;

  const { mutate: completeChat, isPending: isChatCompleting } = chatApi.useCompleteChat();

  const { mutate: updateChat, isPending: isChatUpdating } = chatApi.useUpdate({
    onMutate: (data) => {
      patchChatQueryData(data.id, data);
    },
  });

  const sendMessage = useCallback(
    (
      prompt: string,
      model: string,
      generationOptions?: Array<ChatGenerationOption>,
      attachedItems?: Array<AttachedListItem>,
      attachedImages?: Array<ImageData>,
    ): void => {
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

      const triggerCompletion = (data: EntityPartial<ChatResponse>): void => {
        const completePayload = prepareCompleteChatPayload({
          chatId: data.id!,
          messageId: payload.chat!.history.currentId,
          messages: createMessagesList(payload.chat!.history, payload.chat!.history.currentId),
          sessionId: socketSessionId,
          model,
          generationOptions,
          terminalId,
        });

        completeChat(completePayload);
      };

      // NOTE: Temporary chats are never persisted (no POST /chats/{id}) — apply the same optimistic
      // cache patch `useUpdate`'s onMutate would have done, then trigger completion directly.
      if (isTemporaryChatId(payload.id)) {
        patchChatQueryData(payload.id!, payload);
        triggerCompletion(payload);

        return;
      }

      updateChat(payload, {
        onSuccess: triggerCompletion,
      });
    },
    [chatData, terminalId, socketSessionId, updateChat, completeChat],
  );

  const result = {
    sendMessage,
    isLoading: isChatCompleting || isChatUpdating,
  };

  return result;
}
