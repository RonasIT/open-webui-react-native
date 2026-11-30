import { ChatResponse } from '../models';

export function prepareUpdateMessageInChatPayload(
  oldData: ChatResponse,
  messageId: string,
  newContent: string,
): ChatResponse {
  const messagesMap = { ...oldData.chat.history.messages };
  const message = messagesMap[messageId];

  messagesMap[messageId] = {
    ...message,
    content: newContent,
  };

  // NOTE: Open WebUI 0.13.5+ returns the chat without the legacy `messages` list, only `history`.
  const messagesArray = oldData.chat.messages?.map((msg) =>
    msg.id === messageId ? { ...messagesMap[messageId] } : msg,
  );

  const lastAssistantMessage = oldData.chat.history.lastAssistantMessage;

  const newChatData: ChatResponse = {
    ...oldData,
    chat: {
      ...oldData.chat,
      history: {
        ...oldData.chat.history,
        messages: messagesMap,
        lastAssistantMessage,
      },
      messages: messagesArray,
    },
  };

  return newChatData;
}
