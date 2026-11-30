import { Role } from '@open-webui-react-native/shared/data-access/common';
import { ChatResponse, Message } from '../models';

export function patchCompletedMessage(oldData: ChatResponse | undefined, messageId: string): ChatResponse | undefined {
  if (!oldData) {
    return oldData;
  }

  const { history } = oldData.chat;
  const lastMessage = history.messages[messageId];

  if (lastMessage?.role !== Role.ASSISTANT) {
    return oldData;
  }

  const updatedLastMessage: Message = { ...lastMessage, done: true };

  return {
    ...oldData,
    chat: {
      ...oldData.chat,
      history: {
        ...history,
        messages: { ...history.messages, [updatedLastMessage.id]: updatedLastMessage },
        lastAssistantMessage: history.lastAssistantMessage ?? updatedLastMessage,
      },
    },
  };
}
