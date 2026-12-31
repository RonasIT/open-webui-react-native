import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { chatQueriesKeys } from '../chat-queries-keys';
import { Chat, ChatResponse } from '../models';

// NOTE: Replaces the params with new objects; `patchChatQueryData` merges in place, so it can neither unset a key nor
// give memoized readers of the params a new reference.
export const setChatParamsQueryData = (chatId: string, params: Chat['params']): void => {
  queryClient.setQueryData<ChatResponse>(chatQueriesKeys.get(chatId).queryKey, (current) =>
    current ? new ChatResponse({ ...current, chat: new Chat({ ...current.chat, params }) }) : undefined,
  );
};
