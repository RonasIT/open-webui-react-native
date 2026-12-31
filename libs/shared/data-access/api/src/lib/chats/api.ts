import { EntityPartial } from '@ronas-it/rtkq-entity-api';
import {
  useMutation,
  UseMutationOptions,
  UseMutationResult,
  useInfiniteQuery,
  UseInfiniteQueryResult,
  useQuery,
  UseQueryResult,
  UseQueryOptions,
  InfiniteData,
  Query,
} from '@tanstack/react-query';
import { AxiosError, HttpStatusCode } from 'axios';
import { merge, uniqBy } from 'lodash-es';
import { ApiErrorData } from '@open-webui-react-native/shared/data-access/api-client';
import { getNextPageParam } from '@open-webui-react-native/shared/data-access/common';
import { localDbService } from '@open-webui-react-native/shared/data-access/local-db';
import { refetchOnMountWithStaleCheck } from '@open-webui-react-native/shared/data-access/persist-query-helpers';
import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { useSubscribeToEvent, WebSocketEventName } from '@open-webui-react-native/shared/data-access/websocket';
import { modelsApiConfig } from '../ai-models/config';
import { authApiConfig } from '../auth/config';
import { SignInResponse } from '../auth/models/sign-in-response';
import { foldersApiConfig } from '../folders';
import { archivedChatListQueryKey } from './archived-chat-list-query-keys';
import { chatQueriesKeys, isChatByIdQuery } from './chat-queries-keys';
import { chatServiceConfig } from './configs';
import {
  Chat,
  ChatListItem,
  ChatResponse,
  CompleteChatRequest,
  CompleteChatResponse,
  CreateNewChatRequest,
  GetArchivedChatListRequest,
  MoveChatToFolderRequest,
  ResolveToolCallRequest,
  ShareChatResponse,
} from './models';
import { chatService, SaveChatTerminalArgs } from './service';
import { chatTerminalState$ } from './state';
import {
  getChatReplySnapshot,
  getSearchChatsQueryKey,
  handleChatSocketEvent,
  invalidateArchivedChatListQuery,
  invalidateSearchChatsQuery,
  isTemporaryChatId,
  normalizeChatResponse,
  patchChatQueryData,
  resetChatStreamBuffer,
  resolveUnfinishedReply,
} from './utils';

function useGetChatList(): UseInfiniteQueryResult<Array<ChatListItem>, AxiosError<ApiErrorData>> {
  const result = useInfiniteQuery({
    queryFn: ({ pageParam }) => chatService.getChatList({ page: pageParam }),
    queryKey: chatServiceConfig.getChatListQueryKey,
    initialPageParam: 1,
    // NOTE: `online` would never run the query while offline, so the local database would not be read.
    networkMode: 'offlineFirst',
    refetchOnMount: (query) => refetchOnMountWithStaleCheck(query),
    getNextPageParam: (lastPage, result, lastPageParam) =>
      getNextPageParam({ lastPage, result, lastPageParam, itemsPerPage: chatServiceConfig.chatsPerPage }),
    // NOTE: Pages loaded online and offline overlap: the local database orders its rows by its own copy.
    select: (data) => uniqBy(data.pages.flat(), 'id'),
  });

  // NOTE: No need to subscribe to events in useGetPinnedChatList.
  // For example, if the user has only pinned chats, chatList will return empty (200 OK).
  // In this case, useSubscribeToEvent will be triggered.
  useSubscribeToEvent({
    event: WebSocketEventName.EVENTS,
    queryKey: chatServiceConfig.getChatListQueryKey,
    handleEvent: handleChatSocketEvent,
    isSuccess: result.isSuccess,
  });

  return result as UseInfiniteQueryResult<Array<ChatListItem>, AxiosError<ApiErrorData>>;
}

function useGetPinnedChatList(): UseQueryResult<Array<ChatListItem>, AxiosError<ApiErrorData>> {
  const result = useQuery({
    queryFn: () => chatService.getPinnedChatList(),
    queryKey: chatServiceConfig.getPinnedChatListQueryKey,
    // NOTE: `online` would never run the query while offline, so the local database would not be read.
    networkMode: 'offlineFirst',
  });

  return result as UseQueryResult<Array<ChatListItem>, AxiosError<ApiErrorData>>;
}

function useSearchInfinite(
  text: string,
  options?: { includeFolders?: boolean; includePinned?: boolean },
): UseInfiniteQueryResult<Array<ChatListItem>, AxiosError<ApiErrorData>> {
  const searchText = text.trim();

  return useInfiniteQuery({
    queryFn: ({ pageParam }) =>
      searchText
        ? chatService.searchChatList({ page: pageParam, text: searchText })
        : chatService.getChatList({
            page: pageParam,
            includeFolders: options?.includeFolders,
            includePinned: options?.includePinned,
          }),
    // TODO: Temporary solution because useUpdate patches are broken; remove when omit endpoint logic is implemented
    queryKey: getSearchChatsQueryKey(searchText, options),
    initialPageParam: 1,
    getNextPageParam: (lastPage, result, lastPageParam) =>
      getNextPageParam({ lastPage, result, lastPageParam, itemsPerPage: chatServiceConfig.chatsPerPage }),
    select: (data) => data.pages.flat(),
    staleTime: 0,
    gcTime: 0,
    meta: {
      persist: false,
    },
  });
}

export const getChatQueryOptions = (
  id: string,
  options?: Omit<UseQueryOptions<ChatResponse, AxiosError<ApiErrorData>>, 'queryKey' | 'queryFn'>,
): UseQueryOptions<ChatResponse, AxiosError<ApiErrorData>> => ({
  queryKey: chatQueriesKeys.get(id).queryKey,
  queryFn: async ({ queryKey }) => {
    const cached = queryClient.getQueryData<ChatResponse>(queryKey);

    // NOTE: Reopening during a send must not replace the pending reply with an older history and release the queue.
    if (cached && queryClient.isMutating({ mutationKey: chatServiceConfig.getSendMessageMutationKey(id) })) {
      return cached;
    }

    const previous = getChatReplySnapshot(id);
    const response = await chatService.get(id);

    return resolveUnfinishedReply({
      chatId: id,
      response,
      previous,
    });
  },
  staleTime: 5000,
  ...options,
  // NOTE: `online` would never run the query while offline, so the local database would not be read.
  networkMode: options?.networkMode ?? 'offlineFirst',
  refetchOnReconnect: options?.refetchOnReconnect ?? 'always',
  meta: { ...options?.meta, persist: false },
});

function useGet(
  id: string,
  options?: Omit<UseQueryOptions<ChatResponse, AxiosError<ApiErrorData>>, 'queryKey' | 'queryFn'>,
): UseQueryResult<ChatResponse, AxiosError<ApiErrorData>> {
  return useQuery(getChatQueryOptions(id, options));
}

export function useUpdate(
  options?: UseMutationOptions<ChatResponse, AxiosError<ApiErrorData>, EntityPartial<ChatResponse>>,
): UseMutationResult<ChatResponse, AxiosError<ApiErrorData>, EntityPartial<ChatResponse>> {
  return useMutation({
    mutationFn: (params) => chatService.update(params),
    onSuccess: (chat) => {
      // useGet query
      patchChatQueryData(chat.id, chat);

      // useGetChatList query
      queryClient.setQueryData<InfiniteData<Array<ChatListItem>, number>>(
        chatServiceConfig.getChatListQueryKey,
        (draft) => {
          if (!draft) {
            return undefined;
          }

          let updatedItem: ChatListItem | null = null;

          const updatedPages = draft.pages.map((page) =>
            page.filter((item) => {
              if (item.id === chat.id) {
                updatedItem = merge({}, item, chat);

                return false;
              }

              return true;
            }),
          );

          if (updatedItem) {
            updatedPages[0].unshift(updatedItem);
          }

          return {
            pages: updatedPages,
            pageParams: draft.pageParams,
          };
        },
      );

      // useGetPinnedChatList query
      queryClient.setQueryData<Array<ChatListItem>>(chatServiceConfig.getPinnedChatListQueryKey, (draft) => {
        if (!draft) {
          return undefined;
        }

        return draft.reduce(
          (acc, item) => (item.id === chat.id ? [merge({}, item, chat), ...acc] : [...acc, item]),
          [] as Array<ChatListItem>,
        );
      });

      invalidateSearchChatsQuery();

      // useGetFolderChatList query
      if (chat.folderId) {
        queryClient.setQueryData<InfiniteData<Array<ChatListItem>, number>>(
          foldersApiConfig.getFolderChatListQueryKey(chat.folderId),
          (draft) => {
            if (!draft) {
              return undefined;
            }

            let updatedItem: ChatListItem | null = null;

            const updatedPages = draft.pages.map((page) =>
              page.filter((item) => {
                if (item.id === chat.id) {
                  updatedItem = merge({}, item, chat);

                  return false;
                }

                return true;
              }),
            );

            if (updatedItem) {
              updatedPages[0].unshift(updatedItem);
            }

            return {
              pages: updatedPages,
              pageParams: draft.pageParams,
            };
          },
        );

        // useGetFolderChats query
        queryClient.setQueryData<Array<ChatResponse>>(
          foldersApiConfig.getFolderChatsQueryKey(chat.folderId),
          (draft) => {
            if (!draft) {
              return undefined;
            }

            return draft.reduce(
              (acc, item) => (item.id === chat.id ? [merge({}, item, chat), ...acc] : [...acc, item]),
              [] as Array<ChatResponse>,
            );
          },
        );
      }
    },
    ...options,
  });
}

// NOTE: Not `useUpdate`, which moves the chat to the top of the list. The pick lives in `chatTerminalState$` only while
// it is being saved, so after a failure the chat shows the Terminal the server has.
function useSaveChatTerminal(
  chatId?: string,
): UseMutationResult<ChatResponse, AxiosError<ApiErrorData>, SaveChatTerminalArgs> {
  const mutationKey = chatServiceConfig.getSaveTerminalMutationKey(chatId);

  return useMutation({
    mutationKey,
    mutationFn: (params) => chatService.saveChatTerminal(params),
    // NOTE: A chat's saves go one at a time, so that on a slow network the last pick is also the last one saved.
    scope: { id: mutationKey.join('-') },
    onMutate: ({ chatId, terminalId }) => {
      chatTerminalState$[chatId].set(terminalId ?? '');
    },
    onSuccess: ({ chat }, { chatId }) => {
      patchChatQueryData(chatId, { chat: { terminalId: chat.terminalId ?? null } as Chat });
      // NOTE: A chat request sent before the save can still bring the previous Terminal, so it starts over. Only
      // cancelled, it would also lose the new messages it was sent for.
      void queryClient.refetchQueries({ queryKey: chatQueriesKeys.get(chatId).queryKey, fetchStatus: 'fetching' });
    },
    onSettled: (_data, _error, { chatId }) => {
      const isLastSave = queryClient.isMutating({ mutationKey }) === 1;

      if (isLastSave) {
        chatTerminalState$[chatId].delete();
      }
    },
  });
}

export function useUpdateChatFolder(
  options?: UseMutationOptions<
    ChatResponse,
    AxiosError<ApiErrorData>,
    MoveChatToFolderRequest & { oldFolderId?: string | null }
  >,
): UseMutationResult<
  ChatResponse,
  AxiosError<ApiErrorData>,
  MoveChatToFolderRequest & { oldFolderId?: string | null }
> {
  return useMutation({
    mutationFn: (params) => chatService.updateChatFolder(params),

    onSuccess: (chat, variables) => {
      const oldFolderId = variables.oldFolderId ?? null;
      const newFolderId = chat.folderId ?? null;

      patchChatQueryData(chat.id, { folderId: newFolderId });

      queryClient.setQueryData<InfiniteData<Array<ChatListItem>, number>>(
        chatServiceConfig.getChatListQueryKey,
        (draft) => {
          if (!draft) return;

          const pages = draft.pages.map((page) => page.filter((item) => item.id !== chat.id));

          if (!newFolderId) {
            pages[0] = [{ ...chat } as ChatListItem, ...pages[0]];
          }

          return { pages, pageParams: draft.pageParams };
        },
      );

      queryClient.setQueryData<Array<ChatListItem>>(chatServiceConfig.getPinnedChatListQueryKey, (draft) =>
        draft?.map((item) => (item.id === chat.id ? { ...item, folderId: newFolderId } : item)),
      );

      invalidateSearchChatsQuery();

      if (oldFolderId) {
        queryClient.setQueryData<InfiniteData<Array<ChatListItem>, number>>(
          foldersApiConfig.getFolderChatListQueryKey(oldFolderId),
          (draft) => {
            if (!draft) return;

            const pages = draft.pages.map((page) => page.filter((item) => item.id !== chat.id));

            return { pages, pageParams: draft.pageParams };
          },
        );
      }

      if (newFolderId) {
        queryClient.setQueryData<InfiniteData<Array<ChatListItem>, number>>(
          foldersApiConfig.getFolderChatListQueryKey(newFolderId),
          (draft) => {
            if (!draft) return;

            const pages = draft.pages.map((page) => page.filter((item) => item.id !== chat.id));

            pages[0] = [{ ...chat } as ChatListItem, ...pages[0]];

            return { pages, pageParams: draft.pageParams };
          },
        );
      }
    },

    ...options,
  });
}

export function useDelete(
  options?: UseMutationOptions<void, AxiosError<ApiErrorData>, { id: string; folderId?: string }>,
): UseMutationResult<void, AxiosError<ApiErrorData>, { id: string; folderId?: string }> {
  return useMutation({
    mutationFn: ({ id }) => chatService.delete(id),
    onSuccess: (_, { id, folderId }) => {
      // useGet query
      queryClient.setQueryData(chatQueriesKeys.get(id).queryKey, undefined);

      // useGetChatList query
      queryClient.setQueryData<InfiniteData<Array<ChatListItem>, number>>(
        chatServiceConfig.getChatListQueryKey,
        (draft) => {
          if (!draft) {
            return undefined;
          }

          return {
            pages: draft.pages.map((page) => page.filter((item) => item.id !== id)),
            pageParams: draft.pageParams,
          };
        },
      );

      // useGetPinnedChatList query
      queryClient.setQueryData<Array<ChatListItem>>(chatServiceConfig.getPinnedChatListQueryKey, (draft) => {
        if (!draft) {
          return undefined;
        }

        return draft.filter((item) => item.id !== id);
      });

      invalidateSearchChatsQuery();
      invalidateArchivedChatListQuery();

      // useGetFolderChatList query
      if (folderId) {
        queryClient.setQueryData<InfiniteData<Array<ChatListItem>, number>>(
          foldersApiConfig.getFolderChatListQueryKey(folderId),
          (draft) => {
            if (!draft) {
              return undefined;
            }

            return {
              pages: draft.pages.map((page) => page.filter((item) => item.id !== id)),
              pageParams: draft.pageParams,
            };
          },
        );

        // useGetFolderChats query
        queryClient.setQueryData<Array<ChatResponse>>(foldersApiConfig.getFolderChatsQueryKey(folderId), (draft) => {
          if (!draft) {
            return undefined;
          }

          return draft.filter((item) => item.id !== id);
        });
      }
    },
    ...options,
  });
}

export function useDeleteMessage(
  options?: UseMutationOptions<ChatResponse, AxiosError<ApiErrorData>, { chatId: string; messageId: string }>,
): UseMutationResult<ChatResponse, AxiosError<ApiErrorData>, { chatId: string; messageId: string }> {
  return useMutation({
    mutationFn: async ({ chatId, messageId }) => {
      const previous = getChatReplySnapshot(chatId);
      const response = normalizeChatResponse(await chatService.deleteMessage(chatId, messageId));

      return resolveUnfinishedReply({
        chatId,
        response,
        previous,
      });
    },
    onSuccess: (chat, { chatId }) => {
      // NOTE: Replaced, not patched: patchChatQueryData merges deeply and would keep the deleted messages.
      queryClient.setQueryData(chatQueriesKeys.get(chatId).queryKey, chat);

      // NOTE: The backend bumps updated_at, which moves the chat up in the lists.
      queryClient.invalidateQueries({ queryKey: chatServiceConfig.getChatListQueryKey });
      queryClient.invalidateQueries({ queryKey: chatServiceConfig.getPinnedChatListQueryKey });
      invalidateSearchChatsQuery();

      if (chat.folderId) {
        queryClient.invalidateQueries({ queryKey: foldersApiConfig.getFolderChatListQueryKey(chat.folderId) });
        queryClient.invalidateQueries({ queryKey: foldersApiConfig.getFolderChatsQueryKey(chat.folderId) });
      }
    },
    ...options,
  });
}

export function usePinChat(
  options?: UseMutationOptions<ChatResponse, AxiosError<ApiErrorData>, { isPinned: boolean; id: string }>,
): UseMutationResult<ChatResponse, AxiosError<ApiErrorData>, { isPinned: boolean; id: string }> {
  return useMutation<ChatResponse, AxiosError<ApiErrorData>, { isPinned: boolean; id: string }>({
    mutationFn: ({ id }) => chatService.pinChat(id),
    onSuccess: (chat, { isPinned, id }) => {
      // useGet query
      queryClient.setQueryData<ChatResponse>(chatQueriesKeys.get(id).queryKey, (draft) => {
        return draft ? { ...draft, pinned: isPinned } : undefined;
      });

      // useGetChatList query
      queryClient.setQueryData<InfiniteData<Array<ChatListItem>, number>>(
        chatServiceConfig.getChatListQueryKey,
        (draft) => {
          if (!draft || chat.folderId) {
            return undefined;
          }

          return {
            pages: !isPinned
              ? draft.pages.map((page, index) => (index === 0 ? [chat, ...page] : page))
              : draft.pages.map((page) => page.filter((item) => item.id !== id)),
            pageParams: draft.pageParams,
          };
        },
      );

      // useGetPinnedChatList query
      queryClient.setQueryData<Array<ChatListItem>>(chatServiceConfig.getPinnedChatListQueryKey, (draft) => {
        if (!draft) {
          return undefined;
        }

        return !isPinned ? draft.filter((item) => item.id !== id) : [new ChatListItem(chat), ...draft];
      });

      // useGetFolderChatList query
      if (chat.folderId) {
        queryClient.setQueryData<InfiniteData<Array<ChatListItem>, number>>(
          foldersApiConfig.getFolderChatListQueryKey(chat.folderId),
          (draft) => {
            if (!draft || !chat.folderId) {
              return undefined;
            }

            return {
              pages: !isPinned
                ? draft.pages.map((page, index) => (index === 0 ? [chat, ...page] : page))
                : draft.pages.map((page) => page.filter((item) => item.id !== id)),
              pageParams: draft.pageParams,
            };
          },
        );

        // useGetFolderChats query
        queryClient.setQueryData<Array<ChatResponse>>(
          foldersApiConfig.getFolderChatsQueryKey(chat.folderId),
          (draft) => {
            if (!draft) {
              return undefined;
            }

            return !isPinned ? draft.filter((item) => item.id !== id) : [chat, ...draft];
          },
        );
      }
    },
    ...options,
  });
}

export function useCloneChat(
  options?: UseMutationOptions<ChatResponse, AxiosError<ApiErrorData>, { id: string; title: string }>,
): UseMutationResult<ChatResponse, AxiosError<ApiErrorData>, { id: string; title: string }> {
  return useMutation<ChatResponse, AxiosError<ApiErrorData>, { id: string; title: string }>({
    mutationFn: ({ id, title }) => chatService.cloneChat({ chatId: id, title }),
    onSuccess: (chat, { id }) => {
      // useGetPinnedChatList query
      queryClient.setQueryData<Array<ChatListItem>>(chatServiceConfig.getPinnedChatListQueryKey, (draft) => {
        if (!draft) {
          return undefined;
        }

        const originalChat = draft.find((item) => item.id === id);

        return originalChat ? [new ChatListItem(chat), ...draft] : draft;
      });

      // useGetChatList query
      queryClient.setQueryData<InfiniteData<Array<ChatListItem>, number>>(
        chatServiceConfig.getChatListQueryKey,
        (draft) => {
          if (!draft) {
            return undefined;
          }

          const originalPage = draft.pages.find((page) => page.find((item) => item.id === id));

          return {
            pages: originalPage
              ? draft.pages.map((page, index) => (index === 0 ? [new ChatListItem(chat), ...page] : page))
              : draft.pages,
            pageParams: draft.pageParams,
          };
        },
      );

      // useGetFolders query
      if (chat.folderId) {
        queryClient.setQueryData<InfiniteData<Array<ChatListItem>, number>>(
          foldersApiConfig.getFolderChatListQueryKey(chat.folderId),
          (draft) => {
            if (!draft) {
              return undefined;
            }

            const originalPage = draft.pages.find((page) => page.find((item) => item.id === id));

            return {
              pages: originalPage
                ? draft.pages.map((page, index) => (index === 0 ? [new ChatListItem(chat), ...page] : page))
                : draft.pages,
              pageParams: draft.pageParams,
            };
          },
        );

        // useGetFolderChats query
        queryClient.setQueryData<Array<ChatResponse>>(
          foldersApiConfig.getFolderChatsQueryKey(chat.folderId),
          (draft) => {
            if (!draft) {
              return undefined;
            }

            return [chat, ...draft];
          },
        );
      }
    },
    ...options,
  });
}

function useCreateNewChat(
  options?: UseMutationOptions<ChatResponse, AxiosError, CreateNewChatRequest>,
): UseMutationResult<ChatResponse, AxiosError, CreateNewChatRequest> {
  return useMutation({
    mutationFn: (params) => chatService.createNewChat(params),
    onSuccess: () => {
      invalidateSearchChatsQuery();
    },
    ...options,
  });
}

function useCompleteChat({
  onError,
  ...options
}: UseMutationOptions<CompleteChatResponse, AxiosError, CompleteChatRequest> = {}): UseMutationResult<
  CompleteChatResponse,
  AxiosError,
  CompleteChatRequest
> {
  return useMutation({
    // NOTE: Drop any streaming state left over from a previous (possibly interrupted) response
    // before a new one starts, otherwise its trailing text would prefix the next answer.
    mutationFn: (params) => {
      resetChatStreamBuffer(params.chatId);

      return chatService.completeChat(params);
    },
    ...options,
    onError: (error, variables, onMutateResult, context) => {
      // NOTE: Open WebUI answers 400 when the completion model is missing. Refresh the cached
      // list so the header can drop that id. Other statuses leave the list alone.
      if (error.response?.status === HttpStatusCode.BadRequest) {
        queryClient.invalidateQueries({ queryKey: modelsApiConfig.getModelsQueryKey });
      }

      onError?.(error, variables, onMutateResult, context);
    },
  });
}

function useShareChat({
  onSuccess,
  ...options
}: UseMutationOptions<ShareChatResponse, AxiosError, string>): UseMutationResult<
  ShareChatResponse,
  AxiosError,
  string
> {
  return useMutation<ShareChatResponse, AxiosError, string, unknown>({
    mutationFn: (chatId) => chatService.shareChat(chatId),
    onSuccess: (response, chatId, _onMutateResult, context) => {
      onSuccess?.(response, chatId, _onMutateResult, context);
      patchChatQueryData(chatId, { shareId: response.shareId });
    },
    ...options,
  });
}

function useDeleteShareChatLink(
  options?: UseMutationOptions<void, AxiosError, string>,
): UseMutationResult<void, AxiosError, string> {
  return useMutation<void, AxiosError, string, unknown>({
    mutationFn: (chatId) => chatService.deleteShareChatLink(chatId),
    onSuccess: (_, chatId) => {
      patchChatQueryData(chatId, { shareId: null });
    },
    ...options,
  });
}

function useArchiveChat(
  options?: UseMutationOptions<ChatResponse, AxiosError, { id: string; folderId?: string }>,
): UseMutationResult<ChatResponse, AxiosError, { id: string; folderId?: string }> {
  return useMutation<ChatResponse, AxiosError, { id: string; folderId?: string }, unknown>({
    mutationFn: ({ id }) => chatService.archiveChat(id),
    onSuccess: (_, { id, folderId }) => {
      // useGet query
      queryClient.setQueryData<ChatResponse>(chatQueriesKeys.get(id).queryKey, (draft) => {
        return draft ? { ...draft, archived: true } : undefined;
      });

      // useGetChatList query
      queryClient.setQueryData<InfiniteData<Array<ChatListItem>, number>>(
        chatServiceConfig.getChatListQueryKey,
        (draft) => {
          if (!draft) {
            return undefined;
          }

          return {
            pages: draft.pages.map((page) => page.filter((item) => item.id !== id)),
            pageParams: draft.pageParams,
          };
        },
      );

      // useGetPinnedChatList query
      queryClient.setQueryData<Array<ChatListItem>>(chatServiceConfig.getPinnedChatListQueryKey, (draft) => {
        if (!draft) {
          return undefined;
        }

        return draft.filter((item) => item.id !== id);
      });

      // useGetFolders query
      if (folderId) {
        queryClient.setQueryData<InfiniteData<Array<ChatListItem>, number>>(
          foldersApiConfig.getFolderChatListQueryKey(folderId),
          (draft) => {
            if (!draft) {
              return undefined;
            }

            return {
              pages: draft.pages.map((page) => page.filter((item) => item.id !== id)),
              pageParams: draft.pageParams,
            };
          },
        );

        // useGetFolderChats query
        queryClient.setQueryData<Array<ChatResponse>>(foldersApiConfig.getFolderChatsQueryKey(folderId), (draft) => {
          if (!draft) {
            return undefined;
          }

          return draft.filter((item) => item.id !== id);
        });
      }

      invalidateArchivedChatListQuery();
      const queryCache = queryClient.getQueryCache();
      const searchInfiniteLiveQueries = queryCache.findAll({
        queryKey: archivedChatListQueryKey.searchInfinite().queryKey,
      });
      searchInfiniteLiveQueries.forEach((query) => {
        queryClient.removeQueries({ queryKey: query.queryKey, type: 'all' });
      });
    },
    ...options,
  });
}

function useUnarchiveChat(
  options?: UseMutationOptions<ChatResponse, AxiosError, string>,
): UseMutationResult<ChatResponse, AxiosError, string> {
  return useMutation<ChatResponse, AxiosError, string, unknown>({
    mutationFn: (chatId) => chatService.archiveChat(chatId),
    onSuccess: (chat, chatId) => {
      // useGet query
      queryClient.setQueryData<ChatResponse>(chatQueriesKeys.get(chatId).queryKey, (draft) => {
        return draft ? { ...draft, archived: false } : undefined;
      });

      invalidateArchivedChatListQuery();
      queryClient.invalidateQueries({ queryKey: chatServiceConfig.getChatListQueryKey });
      queryClient.invalidateQueries({ queryKey: chatServiceConfig.getPinnedChatListQueryKey });

      if (chat.folderId) {
        queryClient.invalidateQueries({ queryKey: foldersApiConfig.getFolderChatListQueryKey(chat.folderId) });
        queryClient.removeQueries({
          queryKey: foldersApiConfig.getFolderChatListQueryKey(chat.folderId),
          type: 'inactive',
        });

        queryClient.invalidateQueries({ queryKey: foldersApiConfig.getFolderChatsQueryKey(chat.folderId) });
        queryClient.removeQueries({
          queryKey: foldersApiConfig.getFolderChatsQueryKey(chat.folderId),
          type: 'inactive',
        });
      }
    },
    ...options,
  });
}

function useGetArchivedChatList(
  params: Omit<GetArchivedChatListRequest, 'page'>,
): UseInfiniteQueryResult<Array<ChatListItem>, AxiosError<ApiErrorData>> {
  const result = useInfiniteQuery({
    queryFn: ({ pageParam }) => chatService.getArchivedChatList({ page: pageParam, ...params }),
    queryKey: archivedChatListQueryKey.searchInfinite(params).queryKey,
    initialPageParam: 1,
    getNextPageParam: (lastPage, result, lastPageParam) =>
      getNextPageParam({ lastPage, result, lastPageParam, itemsPerPage: chatServiceConfig.chatsPerPage }),
    select: (data) => data.pages.flat(),
    gcTime: 0,
    staleTime: 0,
    meta: {
      persist: false,
    },
  });

  return result as UseInfiniteQueryResult<Array<ChatListItem>, AxiosError<ApiErrorData>>;
}

function invalidateAllChatListsQueries(): void {
  queryClient.invalidateQueries({ queryKey: chatServiceConfig.getChatListQueryKey });
  queryClient.invalidateQueries({ queryKey: chatServiceConfig.getPinnedChatListQueryKey });
  // NOTE: Invalidate all folders chat lists regardless of folderId
  queryClient.invalidateQueries({ queryKey: foldersApiConfig.getFolderChatListQueryKeyPrefix, exact: false });
  queryClient.invalidateQueries({ queryKey: foldersApiConfig.getFolderChatsQueryKeyPrefix, exact: false });
}

// NOTE: Temporary chats only exist in this cache and are unaffected by server operations.
function isCachedServerChat({ queryKey }: Query): boolean {
  const chatId = queryKey[2];

  return isChatByIdQuery(queryKey) && typeof chatId === 'string' && !isTemporaryChatId(chatId);
}

function invalidateChatsAfterRemoval(): void {
  invalidateAllChatListsQueries();
  invalidateArchivedChatListQuery();

  // NOTE: A late completion can save a removed chat back to SQLite. Keep temporary chats and
  // chats owned by someone else in shared folders, which bulk archive/delete leaves untouched.
  const profile = queryClient.getQueryData<SignInResponse>(authApiConfig.getProfileQueryKey);

  if (profile) {
    queryClient.removeQueries({
      predicate: (query) =>
        isCachedServerChat(query) && (query.state.data as ChatResponse | undefined)?.userId === profile.id,
    });
  }
}

export function useArchiveAllChats(
  options?: UseMutationOptions<void, AxiosError<ApiErrorData>, void>,
): UseMutationResult<void, AxiosError<ApiErrorData>, void> {
  return useMutation({
    mutationFn: () => chatService.archiveAllChats(),
    onSuccess: () => {
      invalidateChatsAfterRemoval();
    },
    ...options,
  });
}

export function useDeleteAllChats(
  options?: UseMutationOptions<void, AxiosError<ApiErrorData>, void>,
): UseMutationResult<void, AxiosError<ApiErrorData>, void> {
  return useMutation({
    mutationFn: () => chatService.deleteAllChats(),
    onSuccess: () => {
      invalidateChatsAfterRemoval();
    },
    ...options,
  });
}

export function useUnarchiveAllChats(
  options: Pick<UseMutationOptions<void, AxiosError<ApiErrorData>, void, number>, 'onSuccess' | 'onError'>,
): UseMutationResult<void, AxiosError<ApiErrorData>, void, number> {
  return useMutation({
    ...options,
    onMutate: () => localDbService.getGeneration(),
    mutationFn: () => chatService.unarchiveAllChats(),
    onSuccess: (...args) => {
      const [, , generation] = args;

      if (generation !== localDbService.getGeneration()) {
        return;
      }

      queryClient.setQueriesData<ChatResponse>({ predicate: isCachedServerChat }, (chat) =>
        chat?.archived ? new ChatResponse({ ...chat, archived: false }) : undefined,
      );
      queryClient.resetQueries({ queryKey: archivedChatListQueryKey.searchInfinite().queryKey });
      invalidateAllChatListsQueries();
      invalidateSearchChatsQuery();

      return options.onSuccess?.(...args);
    },
  });
}

// NOTE: The endpoint restarts generation on the backend, so there is nothing to patch here — the
// continued answer and the updated `output` arrive over the socket into the same assistant message.
export function useResolveToolCall(
  options?: UseMutationOptions<
    void,
    AxiosError<ApiErrorData>,
    { chatId: string; messageId: string; request: ResolveToolCallRequest }
  >,
): UseMutationResult<
  void,
  AxiosError<ApiErrorData>,
  { chatId: string; messageId: string; request: ResolveToolCallRequest }
> {
  return useMutation({
    mutationFn: ({ chatId, messageId, request }) => chatService.resolveToolCall(chatId, messageId, request),
    ...options,
  });
}

export const chatApi = {
  useGet,
  useUpdate,
  useDelete,
  useDeleteMessage,
  usePinChat,
  useCloneChat,
  useGetChatList,
  useGetPinnedChatList,
  useSearchInfinite,
  useCreateNewChat,
  useCompleteChat,
  useShareChat,
  useDeleteShareChatLink,
  useArchiveChat,
  useUnarchiveChat,
  useGetArchivedChatList,
  useUpdateChatFolder,
  useSaveChatTerminal,
  useArchiveAllChats,
  useUnarchiveAllChats,
  useDeleteAllChats,
  useResolveToolCall,
};
