import { useMutation, UseMutationOptions, UseMutationResult } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { ApiErrorData } from '@open-webui-react-native/shared/data-access/api-client';
import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { cancelElicitationsForChat, Chat, chatQueriesKeys, ChatResponse, patchChatQueryData } from '../chats';
import { tasksApiConfig } from './config';
import { StopTaskResponse } from './models';
import { tasksService } from './service';

type StopChatTasksArgs = {
  chatId: string;
  lastMessageId: string;
};

function useStopChatTasks(
  chatId?: string,
  props?: UseMutationOptions<StopTaskResponse, AxiosError<ApiErrorData>, StopChatTasksArgs>,
): UseMutationResult<StopTaskResponse, AxiosError<ApiErrorData>, StopChatTasksArgs> {
  return useMutation({
    mutationKey: tasksApiConfig.getStopChatTasksMutationKey(chatId),
    mutationFn: ({ chatId }) => tasksService.stopChatTasks(chatId),

    // NOTE: Generation must stop in the UI even when the request fails, otherwise the loader
    // hangs with no way out. The web app does the same in `stopResponse()`. Only patch an existing
    // message: a failed save can roll its placeholder back before this request settles.
    onSettled: (_data, _error, { chatId, lastMessageId }) => {
      const chat = queryClient.getQueryData<ChatResponse>(chatQueriesKeys.get(chatId).queryKey);

      if (!chat?.chat.history.messages[lastMessageId]) {
        return;
      }

      patchChatQueryData(chatId, {
        chat: {
          history: {
            messages: {
              [lastMessageId]: {
                done: true,
              },
            },
          },
        } as Chat,
      });
    },

    ...props,

    // NOTE: After `...props`, so a caller's own `onMutate` cannot switch the cancel off: a question the
    // server is waiting on would otherwise stay open after the person stopped the reply.
    onMutate: (variables, context) => {
      cancelElicitationsForChat(variables.chatId);

      return props?.onMutate?.(variables, context);
    },
  });
}

export const tasksApi = {
  useStopChatTasks,
};
