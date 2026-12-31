const versionedRoute = 'v1/chats';

export const chatServiceConfig = {
  versionedRoute,
  listRoute: `${versionedRoute}/`,
  pinnedListRoute: `${versionedRoute}/pinned`,
  getChatRoute: (id: string): string => `${versionedRoute}/${id}`,
  getSendMessageMutationKey: (id?: string): readonly ['send-message', string?] => ['send-message', id],
  getSaveTerminalMutationKey: (id?: string): readonly ['save-chat-terminal', string?] => ['save-chat-terminal', id],
  route: '/chat',
  getChatListQueryKey: ['chat-list'],
  getPinnedChatListQueryKey: ['pinned-chat-list'],
  searchChatsQueryKey: ['search-chats'],
  chatsPerPage: 60,
};
