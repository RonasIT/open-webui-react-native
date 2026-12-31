import {
  useInfiniteQuery,
  UseInfiniteQueryResult,
  useMutation,
  UseMutationOptions,
  UseMutationResult,
  useQuery,
  UseQueryOptions,
  UseQueryResult,
} from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { merge, uniqBy } from 'lodash-es';
import { ApiErrorData } from '@open-webui-react-native/shared/data-access/api-client';
import { getNextPageParam } from '@open-webui-react-native/shared/data-access/common';
import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { FeatureID, isFeatureEnabled } from '@open-webui-react-native/shared/utils/feature-flag';
import { authApi } from '../auth/api';
import { ChatResponse } from '../chats/models/chat-response';
import { terminalsApi } from '../terminals/api';
import { getSelectableTerminals } from '../terminals/utils/get-selectable-terminals';
import { foldersApiConfig } from './config';
import {
  CreateFolderRequest,
  FolderListItem,
  FolderResponse,
  SharedFolderChatListItem,
  SharedFolderListItem,
  UpdateFolderAccessRequest,
  UpdateFolderRequest,
} from './models';
import { foldersService } from './service';
import { FolderTerminal, getFolderTerminal } from './utils/get-folder-terminal';
import { isFolderTerminalSupported } from './utils/is-folder-terminal-supported';

function useGetFolder(
  id: string,
  props?: Omit<UseQueryOptions<FolderResponse, AxiosError<ApiErrorData>>, 'queryKey' | 'queryFn'>,
): UseQueryResult<FolderResponse, AxiosError<ApiErrorData>> {
  return useQuery<FolderResponse, AxiosError<ApiErrorData>>({
    queryFn: () => foldersService.get(id),
    queryKey: foldersApiConfig.getFolderQueryKey(id),
    ...props,
  });
}

function useGetFolderTerminal(folderId?: string | null): { folderTerminal?: FolderTerminal; isLoading: boolean } {
  const id = folderId ?? '';

  const { data: terminals, isError: isTerminalListFailed } = terminalsApi.useGetTerminals({
    enabled: isFeatureEnabled(FeatureID.TERMINAL),
  });
  const {
    data: folder,
    isFetching,
    isFetchedAfterMount,
  } = useQuery<FolderResponse, AxiosError<ApiErrorData>>({
    queryFn: () => foldersService.getChatFolder(id),
    queryKey: foldersApiConfig.getChatFolderQueryKey(id),
    enabled: Boolean(id) && isFolderTerminalSupported(),
    staleTime: 60 * 1000, // 1 minute
    retry: false,
  });

  return {
    folderTerminal: getFolderTerminal(folder, getSelectableTerminals(terminals, isTerminalListFailed)),
    isLoading: isFetching && !isFetchedAfterMount,
  };
}

function useCreateFolder(
  props?: UseMutationOptions<FolderListItem, AxiosError<ApiErrorData>, CreateFolderRequest>,
): UseMutationResult<FolderListItem, AxiosError<ApiErrorData>, CreateFolderRequest> {
  return useMutation<FolderListItem, AxiosError<ApiErrorData>, CreateFolderRequest>({
    mutationFn: foldersService.createFolder,
    mutationKey: foldersApiConfig.createFolderQueryKey,
    onSuccess: (folder) => {
      queryClient.setQueryData<Array<FolderListItem>>(foldersApiConfig.getFoldersQueryKey, (draft) => {
        if (!draft) {
          return undefined;
        }

        return [folder, ...draft];
      });
    },
    ...props,
  });
}

function useUpdateFolder(
  props?: UseMutationOptions<FolderResponse, AxiosError<ApiErrorData>, UpdateFolderRequest>,
): UseMutationResult<FolderResponse, AxiosError<ApiErrorData>, UpdateFolderRequest> {
  return useMutation<FolderResponse, AxiosError<ApiErrorData>, UpdateFolderRequest>({
    mutationFn: foldersService.updateFolder,
    mutationKey: foldersApiConfig.updateFolderQueryKey,
    onSuccess: (response) => {
      queryClient.setQueryData<Array<FolderListItem>>(foldersApiConfig.getFoldersQueryKey, (draft) => {
        if (!draft) {
          return undefined;
        }

        return draft.map((folder) => (folder.id === response.id ? merge({}, folder, response) : folder));
      });

      queryClient.setQueryData<FolderResponse>(foldersApiConfig.getFolderQueryKey(response.id), (draft) => {
        if (!draft) {
          return undefined;
        }

        return merge({}, draft, response);
      });
    },
    ...props,
  });
}

function useUpdateFolderAccess(
  props?: UseMutationOptions<FolderResponse, AxiosError<ApiErrorData>, UpdateFolderAccessRequest>,
): UseMutationResult<FolderResponse, AxiosError<ApiErrorData>, UpdateFolderAccessRequest> {
  return useMutation<FolderResponse, AxiosError<ApiErrorData>, UpdateFolderAccessRequest>({
    mutationFn: foldersService.updateFolderAccess,
    mutationKey: foldersApiConfig.updateFolderAccessQueryKey,
    ...props,
    // NOTE: The endpoint answers with the whole folder, so the cache is replaced rather than merged —
    // merging would keep the grants that have just been revoked. Declared after the spread so that a
    // caller passing its own `onSuccess` cannot drop the cache update.
    onSuccess: (...args) => {
      const [response] = args;

      queryClient.setQueryData<FolderResponse>(foldersApiConfig.getFolderQueryKey(response.id), response);
      props?.onSuccess?.(...args);
    },
  });
}

function useDeleteFolder(
  props?: UseMutationOptions<void, AxiosError<ApiErrorData>, string>,
): UseMutationResult<void, AxiosError<ApiErrorData>, string> {
  return useMutation<void, AxiosError<ApiErrorData>, string>({
    mutationFn: (id) => foldersService.delete(id),
    mutationKey: foldersApiConfig.deleteFolderQueryKey,
    onSuccess: (_, id) => {
      queryClient.setQueryData<Array<FolderListItem>>(foldersApiConfig.getFoldersQueryKey, (draft) => {
        if (!draft) {
          return undefined;
        }

        return draft.filter((folder) => folder.id !== id);
      });
    },
    ...props,
  });
}

function useGetFolders(
  props?: Omit<UseQueryOptions<Array<FolderListItem>, AxiosError<ApiErrorData>>, 'queryKey' | 'queryFn'>,
): UseQueryResult<Array<FolderListItem>, AxiosError<ApiErrorData>> {
  return useQuery<Array<FolderListItem>, AxiosError<ApiErrorData>>({
    queryFn: () => foldersService.getFolders(),
    queryKey: foldersApiConfig.getFoldersQueryKey,
    // NOTE: `online` would never run the query while offline, so the local database would not be read.
    networkMode: 'offlineFirst',
    ...props,
  });
}

function useGetSharedFolders(
  props?: Omit<UseQueryOptions<Array<SharedFolderListItem>, AxiosError<ApiErrorData>>, 'queryKey' | 'queryFn'>,
): UseQueryResult<Array<SharedFolderListItem>, AxiosError<ApiErrorData>> {
  const { data: profile } = authApi.useGetProfile();

  return useQuery<Array<SharedFolderListItem>, AxiosError<ApiErrorData>>({
    queryFn: foldersService.getSharedFolders,
    queryKey: foldersApiConfig.getSharedFoldersQueryKey,
    select: (folders) => folders.filter((folder) => folder.userId !== profile?.id),
    ...props,
  });
}

function useGetFolderChatList(
  folderId: string,
): UseInfiniteQueryResult<Array<SharedFolderChatListItem>, AxiosError<ApiErrorData>> {
  return useInfiniteQuery({
    queryFn: ({ pageParam }) => foldersService.getFolderChatList({ folderId, page: pageParam }),
    queryKey: foldersApiConfig.getFolderChatListQueryKey(folderId),
    initialPageParam: 1,
    // NOTE: `online` would never run the query while offline, so the local database would not be read.
    networkMode: 'offlineFirst',
    getNextPageParam: (lastPage, result, lastPageParam) =>
      getNextPageParam({ lastPage, result, lastPageParam, itemsPerPage: foldersApiConfig.chatsPerPage }),
    // NOTE: Pages loaded online and offline overlap: the local database orders its rows by its own copy.
    select: (data) => uniqBy(data.pages.flat(), 'id'),
    meta: {
      shouldThrottleRefetch: true,
    },
  });
}

function useGetFolderChats(
  folderId: string,
  props?: Omit<UseQueryOptions<Array<ChatResponse>, AxiosError<ApiErrorData>>, 'queryKey' | 'queryFn'>,
): UseQueryResult<Array<ChatResponse>, AxiosError<ApiErrorData>> {
  return useQuery<Array<ChatResponse>, AxiosError<ApiErrorData>>({
    queryFn: () => foldersService.getFolderChats(folderId),
    queryKey: foldersApiConfig.getFolderChatsQueryKey(folderId),
    ...props,
  });
}

export const foldersApi = {
  useGetFolder,
  useGetFolderTerminal,
  useCreateFolder,
  useUpdateFolder,
  useUpdateFolderAccess,
  useDeleteFolder,
  useGetFolders,
  useGetSharedFolders,
  useGetFolderChatList,
  useGetFolderChats,
};
