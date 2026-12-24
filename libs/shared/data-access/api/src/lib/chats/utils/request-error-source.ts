import { ChatMessageError } from '@open-webui-react-native/shared/data-access/websocket';
import { RequestErrorSource } from '../enums';

const requestErrorSources = new Map<string, RequestErrorSource>();

const getRequestErrorKey = (chatId: string, messageId: string): string => JSON.stringify([chatId, messageId]);

const getRequestErrorSource = (
  chatId: string,
  messageId: string,
  error?: ChatMessageError | null,
): RequestErrorSource | undefined => {
  const key = getRequestErrorKey(chatId, messageId);

  if (!error) {
    requestErrorSources.delete(key);

    return undefined;
  }

  return requestErrorSources.get(key);
};

export const markRequestErrorSource = (
  chatId: string,
  messageId: string,
  source: RequestErrorSource,
): void => {
  requestErrorSources.set(getRequestErrorKey(chatId, messageId), source);
};

export const clearRequestErrorSource = (chatId: string, messageId: string): void => {
  requestErrorSources.delete(getRequestErrorKey(chatId, messageId));
};

export const isSaveRequestError = (
  chatId: string,
  messageId: string,
  error?: ChatMessageError | null,
): boolean => Boolean(error && getRequestErrorSource(chatId, messageId, error) === RequestErrorSource.SAVE);

export const isCompletionRequestError = (
  chatId: string,
  messageId: string,
  error?: ChatMessageError | null,
): boolean =>
  Boolean(error && getRequestErrorSource(chatId, messageId, error) === RequestErrorSource.COMPLETION);
