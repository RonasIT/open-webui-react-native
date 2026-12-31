const folderChatListQueryKeyPrefix = ['folders', 'chat-list'];
const folderChatsQueryKeyPrefix = ['folders', 'chats'];

const route = 'v1/folders';

export const foldersApiConfig = {
  route,
  listRoute: `${route}/`,
  chatsRoute: 'v1/chats',
  createFolderQueryKey: ['folders', 'create'],
  updateFolderQueryKey: ['folders', 'update'],
  updateFolderAccessQueryKey: ['folders', 'update-access'],
  deleteFolderQueryKey: ['folders', 'delete'],
  getFoldersQueryKey: ['folders', 'get'],
  getSharedFoldersQueryKey: ['folders', 'shared'],
  getFolderChatListQueryKeyPrefix: folderChatListQueryKeyPrefix,
  getFolderChatListQueryKey: (folderId: string): Array<string> => [...folderChatListQueryKeyPrefix, folderId],
  getFolderChatsQueryKeyPrefix: folderChatsQueryKeyPrefix,
  getFolderChatsQueryKey: (folderId: string): Array<string> => [...folderChatsQueryKeyPrefix, folderId],
  getFolderQueryKey: (folderId: string): Array<string> => ['folders', 'folder', folderId],
  // NOTE: Apart from `getFolderQueryKey`: the edit sheet would open with a folder cached by a chat, and the refetch
  // would reset its form over what the person has already typed.
  getChatFolderQueryKey: (folderId: string): Array<string> => ['folders', 'chat-folder', folderId],
  // NOTE: 'v1/folders/{id}/shared/chats' is capped at 10 items per page by the backend; a larger
  // value makes the infinite query stop after the first page.
  chatsPerPage: 10,
};
