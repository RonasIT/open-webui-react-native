import { AxiosError } from 'axios';
import { ApiErrorData, getErrorMessage } from '@open-webui-react-native/shared/data-access/api-client';
import { Role } from '@open-webui-react-native/shared/data-access/common';
import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { ChatMessageError } from '@open-webui-react-native/shared/data-access/websocket';
import { chatQueriesKeys } from '../../chat-queries-keys';
import { RequestErrorSource } from '../../enums';
import { Chat, ChatResponse } from '../../models';
import { clearChatGenerationAttempt } from '../chat-generation-attempts';
import { patchChatQueryData } from '../patch-get-chat-query';
import {
  clearRequestErrorSource,
  isCompletionRequestError,
  isCompletionRequestErrorSource,
  markRequestErrorSource,
} from '../request-error-source';
import { flushChatStreamBuffer, resetChatStreamBuffer } from './chat-stream-buffers';

// NOTE: A failed turn may end without `done`; set it here and flush first to keep partial text.
export const finishMessageWithError = (
  chatId: string,
  messageId: string,
  error: ChatMessageError | undefined,
  source?: RequestErrorSource,
): void => {
  const cachedMessage = queryClient.getQueryData<ChatResponse>(chatQueriesKeys.get(chatId).queryKey)?.chat.history
    .messages[messageId];

  // NOTE: Do not fabricate a message that another device sent.
  if (!cachedMessage) {
    return;
  }

  if (source) {
    markRequestErrorSource(chatId, messageId, source);
  } else {
    clearRequestErrorSource(chatId, messageId);
  }

  clearChatGenerationAttempt(chatId, messageId);
  flushChatStreamBuffer(chatId, messageId);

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

  resetChatStreamBuffer(chatId, messageId);
};

export const finishMessageWithRequestError = (
  chatId: string,
  messageId: string,
  error: AxiosError<ApiErrorData>,
  source: RequestErrorSource,
): void => {
  const target = queryClient.getQueryData<ChatResponse>(chatQueriesKeys.get(chatId).queryKey)?.chat.history.messages[
    messageId
  ];

  // NOTE: Do not overwrite a message that was removed, already failed, or finished with a reply before a request error arrived.
  if (
    !target ||
    target.role !== Role.ASSISTANT ||
    target.error ||
    (target.done && (Boolean(target.content) || Boolean(target.output?.length)))
  ) {
    return;
  }

  const requestError = new ChatMessageError({
    content: getErrorMessage(error.response?.data, error.response?.status),
  });

  finishMessageWithError(chatId, messageId, requestError, source);
};

export const finishFailedChatSave = (
  chatId: string,
  messageId: string,
  error: AxiosError<ApiErrorData>,
): void => {
  finishMessageWithRequestError(chatId, messageId, error, RequestErrorSource.SAVE);
  // NOTE: The error patch refreshes the cache timestamp; invalidate without refetching so reopening the chat reloads the saved history.
  queryClient.invalidateQueries({ queryKey: chatQueriesKeys.get(chatId).queryKey, refetchType: 'none' });
};

export const shouldIgnoreChatSocketEvent = (chatId: string, messageId: string): boolean => {
  const cachedChat = queryClient.getQueryData<ChatResponse>(chatQueriesKeys.get(chatId).queryKey);

  if (!cachedChat) {
    return false;
  }

  if (!cachedChat.chat.history.messages[messageId]) {
    return true;
  }

  // NOTE: A late stream for a failed turn must not revive it or switch the buffer after the next turn started.
  return Boolean(
    cachedChat.chat.history.currentId !== messageId && isCompletionRequestErrorSource(chatId, messageId),
  );
};

export const markChatResponseStreaming = (chatId: string, messageId: string): void => {
  clearChatGenerationAttempt(chatId, messageId);

  const cachedMessage = queryClient.getQueryData<ChatResponse>(chatQueriesKeys.get(chatId).queryKey)?.chat.history
    .messages[messageId];

  // NOTE: An applied stream event proves the reply is still running after a lost HTTP response; real socket errors stay.
  if (!isCompletionRequestError(chatId, messageId, cachedMessage?.error)) {
    return;
  }

  clearRequestErrorSource(chatId, messageId);
  patchChatQueryData(chatId, {
    chat: {
      history: {
        messages: {
          [messageId]: {
            done: false,
            error: null,
          },
        },
      },
    } as Chat,
  });
};
