import { Chat } from '../models';
import { patchChatQueryData } from './patch-get-chat-query';
import { clearRequestErrorSource } from './request-error-source';

export const prepareChatMessageForContinue = (chatId: string, messageId: string): void => {
  clearRequestErrorSource(chatId, messageId);
  patchChatQueryData(chatId, {
    chat: {
      history: {
        messages: {
          [messageId]: {
            done: false,
            error: null,
          },
        },
      },
    } as Chat,
  });
};
