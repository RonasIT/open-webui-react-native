import { isServerVersionAtLeast } from '../app-configuration/utils/is-server-version-at-least';
import { chatServiceConfig } from '../chats/configs/chat-service-config';

export const tasksApiConfig = {
  getChatRoutes: (chatId: string): { list: string; stop: string } => {
    const id = encodeURIComponent(chatId);
    // NOTE: Open WebUI 0.12.0–0.13.5 uses tasks, 0.14.0+ uses runs; remove with 0.13.5 support.
    const isRunsApiEnabled = isServerVersionAtLeast('0.14.0');
    const list = isRunsApiEnabled ? `${chatServiceConfig.getChatRoute(id)}/runs` : `tasks/chat/${id}`;

    return { list, stop: `${list}/${isRunsApiEnabled ? 'cancel' : 'stop'}` };
  },
  getStopChatTasksMutationKey: (chatId?: string): readonly ['stop-chat-tasks', string?] => [
    'stop-chat-tasks',
    chatId,
  ],
};
