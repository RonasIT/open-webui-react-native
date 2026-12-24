import { useMutation, UseMutationOptions, UseMutationResult } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { ApiErrorData } from '@open-webui-react-native/shared/data-access/api-client';
import { cancelElicitationsForChat, Chat, patchChatQueryData } from '../chats';
import { StopTaskResponse } from './models';
import { tasksService } from './service';

type StopChatTasksArgs = {
  chatId: string;
  lastMessageId: string;
};

function useStopChatTasks(
  props?: UseMutationOptions<StopTaskResponse, AxiosError<ApiErrorData>, StopChatTasksArgs>,
): UseMutationResult<StopTaskResponse, AxiosError<ApiErrorData>, StopChatTasksArgs> {
  return useMutation({
    mutationFn: ({ chatId }) => tasksService.stopChatTasks(chatId),

    ...props,

    // NOTE: After `...props`, so a caller's own `onMutate` cannot switch the stop off: the patch runs
    // before the request so a reply being saved sees Stop at once, and a question the server is waiting
    // on is cancelled. Generation must stop in the UI even when the request fails, otherwise the loader
    // hangs with no way out; the web app does the same in `stopResponse()`.
    onMutate: (variables, context) => {
      cancelElicitationsForChat(variables.chatId);
      patchChatQueryData(variables.chatId, {
        chat: {
          history: {
            messages: {
              [variables.lastMessageId]: {
                done: true,
              },
            },
          },
        } as Chat,
      });

      return props?.onMutate?.(variables, context);
    },
  });
}

export const tasksApi = {
  useStopChatTasks,
};
