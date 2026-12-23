import { Role } from '@open-webui-react-native/shared/data-access/common';
import { getOutputText } from '@open-webui-react-native/shared/data-access/websocket';
import { ChatResponse } from '../models';

// NOTE: Prepares a chat loaded from the backend for the get-chat cache. Mutates and returns the given response.
export const normalizeChatResponse = (response: ChatResponse): ChatResponse => {
  const { history } = response.chat;

  for (const message of Object.values(history.messages)) {
    if (message.role === Role.ASSISTANT) {
      // NOTE: Keep `done: false` on the current reply so a reply still generating after a refetch holds
      // the chat's queue; older branches still normalize to finished.
      if (message.done !== false || message.id !== history.currentId) {
        message.done = true;
      }

      // NOTE: Open WebUI may return assistant text only in the `output` array, while chats saved by
      // older servers keep it in `content`. Derive `content` from `output` when absent so both render.
      if (!message.content) {
        message.content = getOutputText(message.output);
      }
    }
  }

  return response;
};
