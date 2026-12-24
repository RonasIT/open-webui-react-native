import { AxiosError } from 'axios';
import { ApiErrorData, getErrorMessage } from '@open-webui-react-native/shared/data-access/api-client';
import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { ChatMessageError } from '@open-webui-react-native/shared/data-access/websocket';
import { chatQueriesKeys } from '../../chat-queries-keys';
import { Chat, ChatResponse } from '../../models';
import { patchChatQueryData } from '../patch-get-chat-query';
import { flushChatStreamBuffer, resetChatStreamBuffer } from './chat-stream-buffers';

// NOTE: A failed turn may end without `done`; set it here and flush first to keep partial text.
export const finishMessageWithError = (
  chatId: string,
  messageId: string,
  error: ChatMessageError | undefined,
): void => {
  const cachedMessage = queryClient.getQueryData<ChatResponse>(chatQueriesKeys.get(chatId).queryKey)?.chat.history
    .messages[messageId];

  // NOTE: Do not fabricate a message that another device sent.
  if (!cachedMessage) {
    return;
  }

  flushChatStreamBuffer(chatId);

  patchChatQueryData(chatId, {
    chat: {
      history: {
        messages: {
          [messageId]: {
            done: true,
            error,
          },
        },
      },
    } as Chat,
  });

  resetChatStreamBuffer(chatId);
};

export const finishMessageWithRequestError = (
  chatId: string,
  messageId: string,
  error: AxiosError<unknown>,
): void => {
  finishMessageWithError(
    chatId,
    messageId,
    new ChatMessageError({
      content: getErrorMessage(error.response?.data as ApiErrorData | undefined, error.response?.status),
    }),
  );
};
