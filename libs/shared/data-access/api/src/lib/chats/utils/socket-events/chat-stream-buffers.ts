import { MessageSource } from '@open-webui-react-native/shared/data-access/common';
import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import {
  ChatCompletionOutputItem,
  createResponseStreamState,
  ResponseStreamState,
} from '@open-webui-react-native/shared/data-access/websocket';
import { chatQueriesKeys } from '../../chat-queries-keys';
import { ChatResponse } from '../../models';
import { patchChatMessagesWithCompletion } from '../patch-chat-message-with-completion';

interface ChatStreamBuffer {
  messageId: string;
  content: string;
  // NOTE: Kept so the open chat's query cache shows tool calls / reasoning while streaming.
  output?: Array<ChatCompletionOutputItem>;
  // NOTE: Sources arrive only in the first chunk, so they are kept until the response is complete.
  sources?: Array<MessageSource>;
  // NOTE: Reassembles the visible text from `response:completion` deltas.
  streamState: ResponseStreamState;
  frameHandle?: number;
}

const buffers: Record<string, ChatStreamBuffer> = {};

export const getChatStreamBuffer = (chatId: string, messageId: string): ChatStreamBuffer => {
  // NOTE: A buffer left by another reply (an interrupted one, or one streamed for this chat on another
  // device) must not be mixed into this reply.
  if (buffers[chatId]?.messageId !== messageId) {
    resetChatStreamBuffer(chatId);
    buffers[chatId] = { messageId, content: '', streamState: createResponseStreamState() };
  }

  return buffers[chatId];
};

export const flushChatStreamBuffer = (chatId: string, messageId?: string): void => {
  const buffer = buffers[chatId];

  // NOTE: A late event for an earlier reply must not flush the reply now streaming in the same chat.
  if (!buffer || (messageId !== undefined && buffer.messageId !== messageId)) {
    return;
  }

  if (buffer.frameHandle !== undefined) {
    cancelAnimationFrame(buffer.frameHandle);
    buffer.frameHandle = undefined;
  }

  queryClient.setQueryData(chatQueriesKeys.get(chatId).queryKey, (oldData: ChatResponse) =>
    patchChatMessagesWithCompletion(oldData, buffer.messageId, buffer.content, buffer.sources, buffer.output),
  );
};

// NOTE: Limit updates to once per frame (~16ms) because frequent streaming updates
// can cause UI unresponsiveness on low-end Android devices.
export const scheduleChatStreamFlush = (chatId: string): void => {
  const buffer = buffers[chatId];

  if (
    !buffer ||
    buffer.frameHandle !== undefined ||
    !queryClient.getQueryData<ChatResponse>(chatQueriesKeys.get(chatId).queryKey)
  ) {
    return;
  }

  buffer.frameHandle = requestAnimationFrame(() => {
    buffer.frameHandle = undefined;
    flushChatStreamBuffer(chatId);
  });
};

export const resetChatStreamBuffer = (chatId: string, messageId?: string): void => {
  const buffer = buffers[chatId];

  if (messageId !== undefined && buffer?.messageId !== messageId) {
    return;
  }

  if (buffer?.frameHandle !== undefined) {
    cancelAnimationFrame(buffer.frameHandle);
  }

  delete buffers[chatId];
};
