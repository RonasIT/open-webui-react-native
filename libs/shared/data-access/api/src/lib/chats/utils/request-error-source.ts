import { ChatMessageError } from '@open-webui-react-native/shared/data-access/websocket';
import { RequestErrorSource } from '../enums';

const requestErrorSources = new WeakMap<ChatMessageError, RequestErrorSource>();

export const markRequestErrorSource = (error: ChatMessageError, source: RequestErrorSource): void => {
  requestErrorSources.set(error, source);
};

export const isSaveRequestError = (error?: ChatMessageError | null): boolean =>
  Boolean(error && requestErrorSources.get(error) === RequestErrorSource.SAVE);

export const isCompletionRequestError = (error?: ChatMessageError | null): boolean =>
  Boolean(error && requestErrorSources.get(error) === RequestErrorSource.COMPLETION);
