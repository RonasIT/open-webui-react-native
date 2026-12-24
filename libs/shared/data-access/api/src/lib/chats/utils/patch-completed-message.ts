import { Role } from '@open-webui-react-native/shared/data-access/common';
import { Chat, ChatResponse, History, Message } from '../models';
import { clearRequestErrorSource, isCompletionRequestError } from './request-error-source';

export function patchCompletedMessage(
  oldData: ChatResponse | undefined,
  chatId: string,
  messageId: string,
): ChatResponse | undefined {
  if (!oldData) {
    return oldData;
  }

  const { history } = oldData.chat;
  const lastMessage = history.messages[messageId];

  if (lastMessage?.role !== Role.ASSISTANT) {
    return oldData;
  }

  const isCompletionError = isCompletionRequestError(chatId, messageId, lastMessage.error);

  if (isCompletionError) {
    clearRequestErrorSource(chatId, messageId);
  }

  const updatedLastMessage = new Message({
    ...lastMessage,
    done: true,
    error: isCompletionError ? null : lastMessage.error,
  });

  // NOTE: Real instances, not spreads: the caller runs `instanceToPlain` on the result to save it locally, and a
  // plain object keeps camelCase keys and Dayjs dates that the local save cannot store. `lastAssistantMessage`
  // is left to the `History` getter — as an own field it would shadow the getter with the pre-completion message.
  return new ChatResponse({
    ...oldData,
    chat: new Chat({
      ...oldData.chat,
      history: new History({
        currentId: history.currentId,
        messages: { ...history.messages, [updatedLastMessage.id]: updatedLastMessage },
      }),
    }),
  });
}
