import { onlineManager } from '@tanstack/react-query';
import { Role } from '@open-webui-react-native/shared/data-access/common';
import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { tasksService } from '../../tasks/service';
import { chatQueriesKeys } from '../chat-queries-keys';
import { ChatResponse, Message } from '../models';
import { getPendingToolCall } from './get-pending-tool-call';

export interface ChatReplySnapshot {
  currentId?: string;
  reply?: Message;
  wasDone?: boolean;
}

export interface ResolveUnfinishedReplyArgs {
  chatId: string;
  response: ChatResponse;
  previous: ChatReplySnapshot;
}

// NOTE: The cached reply is mutated in place by patches, so callers snapshot it before awaiting a request.
export function getChatReplySnapshot(chatId: string): ChatReplySnapshot {
  const history = queryClient.getQueryData<ChatResponse>(chatQueriesKeys.get(chatId).queryKey)?.chat.history;
  const reply = history?.messages?.[history.currentId];

  return { currentId: history?.currentId, reply, wasDone: reply?.done };
}

// NOTE: An interrupted reply can stay unfinished on the server, and a late load must not undo a
// completion, Stop, tool approval, streaming progress, branch switch or a new turn.
export async function resolveUnfinishedReply({
  chatId,
  response,
  previous,
}: ResolveUnfinishedReplyArgs): Promise<ChatResponse> {
  const queryKey = chatQueriesKeys.get(chatId).queryKey;
  const latest = queryClient.getQueryData<ChatResponse>(queryKey);

  // NOTE: A branch switch or a new turn changed the chat while the request was in flight; keep it.
  if (latest && latest.chat.history.currentId !== previous.currentId) {
    return latest;
  }

  const { history } = response.chat;
  const message = history.messages[history.currentId];

  if (message?.role !== Role.ASSISTANT || message.done === true || !onlineManager.isOnline()) {
    return response;
  }

  const isInterrupted = !getPendingToolCall(message) && !(await tasksService.hasActiveChatTasks(chatId));
  const latestData = queryClient.getQueryData<ChatResponse>(queryKey);

  if (latestData && latestData.chat.history.currentId !== previous.currentId) {
    return latestData;
  }

  const latestHistory = latestData?.chat.history;
  const current = latestHistory?.currentId === message.id ? latestHistory.messages[message.id] : undefined;
  const hasChanged = current !== previous.reply || current?.done !== previous.wasDone;

  // NOTE: Keep newer cached state that arrived during either request: a branch reply that changed,
  // a completion, Stop, tool approval or streaming progress must not be undone by a stale response.
  if (
    current &&
    ((hasChanged && !isInterrupted) ||
      ((hasChanged || isInterrupted) && (current.done || getPendingToolCall(current))))
  ) {
    history.messages[message.id] = current;
  } else if (isInterrupted) {
    message.done = true;
  }

  return response;
}
