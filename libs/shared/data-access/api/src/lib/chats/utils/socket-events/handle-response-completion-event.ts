import { plainToInstance } from 'class-transformer';
import {
  applyResponseStreamEvent,
  ChatEventBase,
  getOutputText,
  getResponseStreamOutput,
  ResponseStreamEvent,
} from '@open-webui-react-native/shared/data-access/websocket';
import { clearChatGenerationAttempt } from '../chat-generation-attempts';
import { getChatStreamBuffer, scheduleChatStreamFlush } from './chat-stream-buffers';
import {
  clearCompletionRequestError,
  isSupersededCompletionRequestError,
} from './finish-message-with-error';

// NOTE: Unlike `chat:completion` its payload is an *increment* — a Responses-API delta event — so the
// text is accumulated rather than replaced. The terminal `done` signal still arrives via
// `chat:completion`, so nothing here completes the message.
export const handleResponseCompletionEvent = (socketResponse: ChatEventBase): void => {
  const { chatId, messageId } = socketResponse;

  if (isSupersededCompletionRequestError(chatId, messageId)) {
    return;
  }

  const event = plainToInstance(ResponseStreamEvent, socketResponse.data.data);
  const buffer = getChatStreamBuffer(chatId, messageId);

  if (!applyResponseStreamEvent(buffer.streamState, event)) {
    return;
  }

  clearChatGenerationAttempt(chatId, messageId);
  clearCompletionRequestError(chatId, messageId);

  // NOTE: Rebuilt on every event: while the model thinks, only the reasoning item in `output` changes.
  buffer.output = getResponseStreamOutput(buffer.streamState);

  const content = getOutputText(buffer.output);

  if (content) {
    buffer.content = content;
  }

  scheduleChatStreamFlush(chatId);
};
