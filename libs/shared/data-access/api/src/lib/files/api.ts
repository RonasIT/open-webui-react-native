import {
  Query,
  useMutation,
  UseMutationOptions,
  UseMutationResult,
  useQueries,
  useQuery,
  UseQueryOptions,
  UseQueryResult,
} from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { ApiErrorData } from '@open-webui-react-native/shared/data-access/api-client';
import {
  FileData,
  FileDataContent,
  FileProcessStatus,
  ImageData,
} from '@open-webui-react-native/shared/data-access/common';
import { filesApiConfig } from './config';
import { ProcessStatusResponse } from './models';
import { filesService } from './service';

function useUploadFile(
  props?: UseMutationOptions<FileData, AxiosError<ApiErrorData>, FormData>,
): UseMutationResult<FileData, AxiosError<ApiErrorData>, FormData> {
  return useMutation<FileData, AxiosError<ApiErrorData>, FormData>({
    mutationFn: filesService.uploadFile,
    mutationKey: filesApiConfig.uploadFileQueryKey,
    ...props,
  });
}

function useUploadImage(
  props?: UseMutationOptions<FileData, AxiosError<ApiErrorData>, ImageData>,
): UseMutationResult<FileData, AxiosError<ApiErrorData>, ImageData> {
  return useMutation<FileData, AxiosError<ApiErrorData>, ImageData>({
    mutationFn: filesService.uploadImage,
    mutationKey: filesApiConfig.uploadImageQueryKey,
    ...props,
  });
}

function useGetFileContent(
  id?: string,
  props?: UseQueryOptions<FileDataContent, AxiosError<ApiErrorData>>,
): UseQueryResult<FileDataContent, AxiosError<ApiErrorData>> {
  return useQuery<FileDataContent, AxiosError<ApiErrorData>>({
    queryFn: () => filesService.getFileContent(id!),
    queryKey: filesApiConfig.getFileContentQueryKey(id!),
    enabled: !!id,
    ...props,
  });
}

// NOTE: A document is read by the server in the background after its upload; the status is polled once a
// second, as the web app's stream does, until it settles. A request that still fails after its retries
// stops the polling and counts as a failed file, unless a settled status already came. `onProcessSettled` gets the
// settled answer once, like a mutation's `onSuccess`.
function useGetFilesProcessStatus(
  ids: Array<string>,
  onProcessSettled: (id: string, response: ProcessStatusResponse) => void,
): Record<string, FileProcessStatus> {
  return useQueries({
    queries: ids.map((id) => ({
      queryFn: async () => {
        const response = await filesService.getFileProcessStatus(id);

        if (response.status === FileProcessStatus.COMPLETED || response.status === FileProcessStatus.FAILED) {
          onProcessSettled(id, response);
        }

        return response;
      },
      queryKey: filesApiConfig.getFileProcessStatusQueryKey(id),
      refetchInterval: ({ state }: Query<ProcessStatusResponse, AxiosError<ApiErrorData>>) =>
        state.status === 'error' ||
        state.data?.status === FileProcessStatus.COMPLETED ||
        state.data?.status === FileProcessStatus.FAILED
          ? false
          : 1000,
      meta: { persist: false },
    })),
    combine: (results) =>
      Object.fromEntries(
        ids.map((id, index) => [
          id,
          results[index].isError
            ? FileProcessStatus.FAILED
            : (results[index].data?.status ?? FileProcessStatus.PENDING),
        ]),
      ),
  });
}

export const filesApi = {
  useUploadFile,
  useUploadImage,
  useGetFileContent,
  useGetFilesProcessStatus,
};
