import { MessageSource, Role } from '@open-webui-react-native/shared/data-access/common';
import { ChatResponse, Message } from '../models';

export function patchChatMessagesWithCompletion(
  oldData: ChatResponse | undefined,
  messageId: string,
  newContent: string,
  sources?: Array<MessageSource>,
  output?: Message['output'],
): ChatResponse | undefined {
  if (!oldData) {
    return oldData;
  }

  const { history } = oldData.chat;
  const lastMessage = history.messages[messageId];

  // NOTE: Events come for every chat of the user, including replies generated on another device that
  // this cache does not have. Writing them into the current branch would replace the answer shown here.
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
