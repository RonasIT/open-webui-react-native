import { MessageSource, Role } from '@open-webui-react-native/shared/data-access/common';
import { ChatResponse, Message } from '../models';

export function patchChatMessagesWithCompletion(
  oldData: ChatResponse | undefined,
  newContent: string,
  sources?: Array<MessageSource>,
  output?: Message['output'],
): ChatResponse | undefined {
  if (!oldData) {
    return oldData;
  }

  const { history } = oldData.chat;
  const lastMessage = history.messages[history.currentId];

  if (lastMessage?.role !== Role.ASSISTANT) {
    return oldData;
  }

  const updatedLastMessage: Message = {
    ...lastMessage,
    content: newContent,
    output: output ?? lastMessage.output,
    sources: sources,
  };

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
