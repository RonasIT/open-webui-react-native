import { instanceToPlain, plainToInstance } from 'class-transformer';
import { LocalChat, localDbService } from '@open-webui-react-native/shared/data-access/local-db';
import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import {
  ChatEventBase,
  ChatCompletionChunk,
  ChatMessageError,
  getOutputText,
  seedResponseStreamState,
} from '@open-webui-react-native/shared/data-access/websocket';
import { hapticFeedbackService } from '@open-webui-react-native/shared/utils/haptic-feedback-service';
import { chatQueriesKeys } from '../../chat-queries-keys';
import { ChatResponse } from '../../models';
import { saveChatLocally } from '../../service';
import { clearChatGenerationAttempt } from '../chat-generation-attempts';
import { patchCompletedMessage } from '../patch-completed-message';
import { isTemporaryChatId } from '../temporary-chat-id';
import {
  flushChatStreamBuffer,
  getChatStreamBuffer,
  resetChatStreamBuffer,
  scheduleChatStreamFlush,
} from './chat-stream-buffers';
import {
  clearCompletionRequestError,
  finishMessageWithError,
  isSupersededCompletionRequestError,
} from './finish-message-with-error';

// NOTE: `chat:completion` always carries a *snapshot* of the response so far, so its payload
// replaces the buffered content rather than being appended to it. The text streams as deltas via
// `response:completion`, and this event carries the tool-call boundaries and the terminal `done`.
// Both remain authoritative, which is why a snapshot also re-seeds the delta accumulator.
export const handleChatCompletionEvent = async (socketResponse: ChatEventBase): Promise<void> => {
  const { chatId, messageId } = socketResponse;

  if (isSupersededCompletionRequestError(chatId, messageId)) {
    return;
  }

  const chatCompletionData = plainToInstance(ChatCompletionChunk, socketResponse.data.data);

  // NOTE: A provider error has no `done`; finish before touching the buffer to keep cached text.
  if (chatCompletionData.error) {
    finishMessageWithError(chatId, messageId, new ChatMessageError({ content: chatCompletionData.error }));

    return;
  }

  const buffer = getChatStreamBuffer(chatId, messageId);

  if (chatCompletionData.sources) {
    buffer.sources = chatCompletionData.sources;
  }

  if (chatCompletionData.output) {
    buffer.output = chatCompletionData.output;
    // NOTE: Delta `output_index` values are relative to this same array, so re-seeding by array
    // position keeps the deltas that follow a tool call aligned with what the server sent.
    buffer.streamState = seedResponseStreamState(chatCompletionData.output);
  }

  // NOTE: Assistant text comes either as a flat `content` string or inside an `output` array
  // (Responses API format). Fall back to the latter so streamed content
  // renders and — importantly — the terminal `done` branch below still runs.
  const content = chatCompletionData.content || getOutputText(chatCompletionData.output);

  if (content) {
    buffer.content = content;
  }

  // NOTE: A snapshot can change `output` without changing the visible text — a tool call awaiting
  // the user's approval arrives exactly like that. Flushing on `output` too is what lets the UI see
  // it; keying the flush off `content` alone left such a snapshot stuck in the buffer.
  if (content || chatCompletionData.output) {
    if (!chatCompletionData.done && (content || chatCompletionData.output?.length)) {
      clearChatGenerationAttempt(chatId, messageId);
      clearCompletionRequestError(chatId, messageId);
    }

    scheduleChatStreamFlush(chatId);
  }

  if (chatCompletionData.done) {
    clearChatGenerationAttempt(chatId, messageId);
    // NOTE: Apply the buffered content synchronously — a pending frame would otherwise land after
    // the buffer is dropped below, leaving the message rendered without its final text.
    flushChatStreamBuffer(chatId);

    const patched = patchCompletedMessage(
      queryClient.getQueryData<ChatResponse>(chatQueriesKeys.get(chatId).queryKey),
      messageId,
    );

    if (patched) {
      queryClient.setQueryData(chatQueriesKeys.get(chatId).queryKey, patched);

      if (!isTemporaryChatId(chatId)) {
        void saveChatLocally(instanceToPlain(patched) as LocalChat, localDbService.getGeneration());
      }
    }

    resetChatStreamBuffer(chatId);
    await hapticFeedbackService.trigger();
  }
};
