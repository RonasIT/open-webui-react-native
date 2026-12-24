import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { ChatMessageError } from '@open-webui-react-native/shared/data-access/websocket';
import { chatQueriesKeys, isChatByIdQuery } from '../chat-queries-keys';
import { RequestErrorSource } from '../enums';
import { ChatResponse } from '../models';

const requestErrorSources = new Map<string, Map<string, RequestErrorSource>>();

const getRequestErrorSource = (chatId: string, messageId: string): RequestErrorSource | undefined =>
  requestErrorSources.get(chatId)?.get(messageId);

const pruneChatRequestErrorSources = (chatId: string): void => {
  const chatSources = requestErrorSources.get(chatId);

  if (!chatSources) {
    return;
  }

  const messages = queryClient.getQueryData<ChatResponse>(chatQueriesKeys.get(chatId).queryKey)?.chat.history.messages;

  if (!messages) {
    requestErrorSources.delete(chatId);

    return;
  }

  for (const messageId of [...chatSources.keys()]) {
    // NOTE: Keep a completion marker when a refetch clears its error; a lost request's stream can still arrive late.
    if (!messages[messageId] || (chatSources.get(messageId) === RequestErrorSource.SAVE && !messages[messageId]?.error)) {
      chatSources.delete(messageId);
    }
  }

  if (!chatSources.size) {
    requestErrorSources.delete(chatId);
  }
};

export const markRequestErrorSource = (chatId: string, messageId: string, source: RequestErrorSource): void => {
  const chatSources = requestErrorSources.get(chatId) ?? new Map<string, RequestErrorSource>();

  chatSources.set(messageId, source);
  requestErrorSources.set(chatId, chatSources);
};

export const clearRequestErrorSource = (chatId: string, messageId: string): void => {
  const chatSources = requestErrorSources.get(chatId);

  if (!chatSources) {
    return;
  }

  chatSources.delete(messageId);

  if (!chatSources.size) {
    requestErrorSources.delete(chatId);
  }
};

export const isSaveRequestError = (
  chatId: string,
  messageId: string,
  error?: ChatMessageError | null,
): boolean => Boolean(error && getRequestErrorSource(chatId, messageId) === RequestErrorSource.SAVE);

export const isCompletionRequestError = (
  chatId: string,
  messageId: string,
  error?: ChatMessageError | null,
): boolean => Boolean(error && getRequestErrorSource(chatId, messageId) === RequestErrorSource.COMPLETION);

export const isCompletionRequestErrorSource = (chatId: string, messageId: string): boolean =>
  getRequestErrorSource(chatId, messageId) === RequestErrorSource.COMPLETION;

// NOTE: Drop source markers with their chat query or cleared message error so a long session does not keep stale ids.
queryClient.getQueryCache().subscribe((event) => {
  if (!isChatByIdQuery(event.query.queryKey)) {
    return;
  }

  const chatId = event.query.queryKey[2];

  if (typeof chatId !== 'string') {
    return;
  }

  if (event.type === 'removed') {
    requestErrorSources.delete(chatId);

    return;
  }

  if (event.type === 'updated' && requestErrorSources.has(chatId)) {
    setTimeout(() => pruneChatRequestErrorSources(chatId), 0);
  }
});
