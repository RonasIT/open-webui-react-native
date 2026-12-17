import { plainToInstance } from 'class-transformer';
import { getApiService } from '@open-webui-react-native/shared/data-access/api-client';
import { isServerVersionAtLeast } from '../app-configuration/utils/is-server-version-at-least';
import { chatServiceConfig } from '../chats/configs/chat-service-config';
import { tasksApiConfig } from './config';
import { StopTaskResponse } from './models';

class TasksService {
  public async stopChatTasks(chatId: string): Promise<StopTaskResponse> {
    const encodedChatId = encodeURIComponent(chatId);
    // NOTE: Open WebUI 0.12.0–0.13.5 stops a chat's replies at /tasks/chat/{id}/stop, 0.14.0+ at
    // /v1/chats/{id}/runs/cancel; the answer is the same; remove with 0.13.5 support.
    const route = isServerVersionAtLeast('0.14.0')
      ? `${chatServiceConfig.getChatRoute(encodedChatId)}/runs/cancel`
      : `${tasksApiConfig.route}/chat/${encodedChatId}/stop`;
    const response = await getApiService().post<StopTaskResponse>(route);

    return plainToInstance(StopTaskResponse, response, { excludeExtraneousValues: true });
  }
}

export const tasksService = new TasksService();
