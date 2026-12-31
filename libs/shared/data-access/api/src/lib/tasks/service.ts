import { plainToInstance } from 'class-transformer';

import { getApiService } from '@open-webui-react-native/shared/data-access/api-client';

import { tasksApiConfig } from './config';
import { ChatTasksResponse, StopTaskResponse } from './models';

class TasksService {
  public async hasActiveChatTasks(chatId: string): Promise<boolean> {
    try {
      const { list } = tasksApiConfig.getChatRoutes(chatId);
      // NOTE: The probe runs in the background, so a server error must not toast.
      const response = await getApiService().get<ChatTasksResponse>(list, { skipToast: true });
      const { runIds, taskIds } = plainToInstance(ChatTasksResponse, response, {
        excludeExtraneousValues: true,
        enableImplicitConversion: true,
      });
      // NOTE: Open WebUI 0.12.0–0.13.5 returns task_ids, 0.14.0+ returns run_ids; remove with 0.13.5 support.
      const ids = runIds ?? taskIds;

      return !Array.isArray(ids) || ids.length > 0;
    } catch {
      // NOTE: A failed check cannot prove the reply stopped.
      return true;
    }
  }

  public async stopChatTasks(chatId: string): Promise<StopTaskResponse> {
    const { stop } = tasksApiConfig.getChatRoutes(chatId);
    const response = await getApiService().post<StopTaskResponse>(stop);

    return plainToInstance(StopTaskResponse, response, { excludeExtraneousValues: true });
  }
}

export const tasksService = new TasksService();
