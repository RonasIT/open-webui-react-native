import { onlineManager } from '@tanstack/react-query';
import { Role } from '@open-webui-react-native/shared/data-access/common';
import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { tasksService } from '../../tasks/service';
import { chatQueriesKeys } from '../chat-queries-keys';
import { ChatResponse, Message } from '../models';
import { getPendingToolCall } from './get-pending-tool-call';

export interface ResolveUnfinishedReplyArgs {
  chatId: string;
  response: ChatResponse;
  previousReply?: Message;
  wasPreviousReplyDone?: boolean;
}

// NOTE: An interrupted reply can stay unfinished on the server, and a late load must not undo a
// completion, Stop or tool approval that arrived while the request was in flight.
export async function resolveUnfinishedReply({
  chatId,
  response,
  previousReply,
  wasPreviousReplyDone,
}: ResolveUnfinishedReplyArgs): Promise<ChatResponse> {
  const { history } = response.chat;
  const message = history.messages[history.currentId];

  if (message?.role !== Role.ASSISTANT || message.done !== false || !onlineManager.isOnline()) {
    return response;
  }

  const isInterrupted = !getPendingToolCall(message) && !(await tasksService.hasActiveChatTasks(chatId));
  // NOTE: Stop and generation errors can set done in place while either request is in flight.
  const latest = queryClient.getQueryData<ChatResponse>(chatQueriesKeys.get(chatId).queryKey)?.chat.history;
  const current = latest?.currentId === message.id ? latest.messages[message.id] : undefined;
  const hasChanged = current !== previousReply || current?.done !== wasPreviousReplyDone;

  // NOTE: Keep a completion or tool approval received during either request, and a cached
  // completion when the loaded reply is already finished (the response can be stale).
  if (current && (hasChanged || isInterrupted) && (current.done || getPendingToolCall(current))) {
    history.messages[message.id] = current;
  } else if (isInterrupted) {
    message.done = true;
  }

  return response;
}
