import { Chat, ChatResponse, History, Message } from '../models';

export interface SentMessageRollback {
  assistantMessageId: string;
  userMessageId?: string;
  previousCurrentId: string;
  previousChildrenIds?: Array<string>;
  previousModels: Array<string>;
  previousFiles?: Chat['files'];
}

// NOTE: Removes only the optimistic user/assistant pair of a failed send, keeping newer cache changes.
export function rollbackSentMessage(draft: ChatResponse, rollback: SentMessageRollback): ChatResponse {
  const { history } = draft.chat;

  if (!history.messages[rollback.assistantMessageId]) {
    return draft;
  }

  const messages = { ...history.messages };
  const { userMessageId } = rollback;

  if (userMessageId) {
    delete messages[userMessageId];
  }
  delete messages[rollback.assistantMessageId];

  const previousMessage = messages[rollback.previousCurrentId];

  if (userMessageId && previousMessage?.childrenIds?.includes(userMessageId)) {
    messages[rollback.previousCurrentId] = new Message({
      ...previousMessage,
      childrenIds: rollback.previousChildrenIds,
    });
  }

  const currentId =
    history.currentId === rollback.assistantMessageId ? rollback.previousCurrentId : history.currentId;

  return new ChatResponse({
    ...draft,
    chat: new Chat({
      ...draft.chat,
      history: new History({ messages, currentId }),
      models: rollback.previousModels,
      files: rollback.previousFiles,
    }),
  });
}
