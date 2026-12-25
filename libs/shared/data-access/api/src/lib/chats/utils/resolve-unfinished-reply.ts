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

// NOTE: Keep newer cached state that arrived while the request was in flight; a stale response must
// not undo a changed reply, completion, Stop, tool approval, streaming progress or continuation.
const shouldKeepCachedReply = (current: Message, hasChanged: boolean, isInterrupted: boolean): boolean =>
  (hasChanged && !isInterrupted) ||
  ((hasChanged || isInterrupted) && Boolean(current.done || getPendingToolCall(current)));

// NOTE: An interrupted reply can stay unfinished on the server, and a late load must not undo a
// completion, Stop, tool approval, streaming progress, branch switch or a new turn.
export async function resolveUnfinishedReply({
  chatId,
  response,
  previous,
}: ResolveUnfinishedReplyArgs): Promise<ChatResponse> {
  const queryKey = chatQueriesKeys.get(chatId).queryKey;

  const getChangedChat = (): ChatResponse | undefined => {
    const latest = queryClient.getQueryData<ChatResponse>(queryKey);

    return latest && latest.chat.history.currentId !== previous.currentId ? latest : undefined;
  };

  const changedChat = getChangedChat();

  // NOTE: A branch switch or a new turn changed the chat while the request was in flight; keep it.
  if (changedChat) {
    return changedChat;
  }

  const { history } = response.chat;
  const message = history.messages[history.currentId];

  if (message?.role !== Role.ASSISTANT || !onlineManager.isOnline()) {
    return response;
  }

  const isInterrupted =
    message.done === true
      ? false
      : !getPendingToolCall(message) && !(await tasksService.hasActiveChatTasks(chatId));
  const changedAfterProbe = getChangedChat();

  if (changedAfterProbe) {
    return changedAfterProbe;
  }

  const latestHistory = queryClient.getQueryData<ChatResponse>(queryKey)?.chat.history;
  const current = latestHistory?.currentId === message.id ? latestHistory.messages[message.id] : undefined;
  const hasChanged = current !== previous.reply || current?.done !== previous.wasDone;

  if (current && shouldKeepCachedReply(current, hasChanged, isInterrupted)) {
    history.messages[message.id] = current;
  } else if (isInterrupted) {
    message.done = true;
  }

  return response;
}
