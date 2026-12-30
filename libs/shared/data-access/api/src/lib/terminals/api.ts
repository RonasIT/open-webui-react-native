import { useQuery, UseQueryOptions, UseQueryResult } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { ApiErrorData } from '@open-webui-react-native/shared/data-access/api-client';
import { useGetAppConfiguration } from '../app-configuration/api';
import { terminalsApiConfig } from './config';
import { CwdResponse, Terminal, TerminalFile } from './models';
import { terminalsService } from './service';
import { TerminalSession } from './types';

function useGetTerminals(
  props?: Partial<UseQueryOptions<Array<Terminal>, AxiosError<ApiErrorData>>>,
): UseQueryResult<Array<Terminal>, AxiosError<ApiErrorData>> {
  const { data: config } = useGetAppConfiguration();

  return useQuery<Array<Terminal>, AxiosError<ApiErrorData>>({
    queryFn: terminalsService.getTerminals,
    queryKey: terminalsApiConfig.getTerminalsQueryKey(config?.version),
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: false,
    ...props,
  });
}

// NOTE: Files change on the Terminal at any time, so these are read again on every open and never cached or persisted.
function useGetTerminalCwd(
  session: TerminalSession,
  props?: Partial<UseQueryOptions<CwdResponse, AxiosError<ApiErrorData>>>,
): UseQueryResult<CwdResponse, AxiosError<ApiErrorData>> {
  return useQuery<CwdResponse, AxiosError<ApiErrorData>>({
    queryFn: () => terminalsService.getCwd(session),
    queryKey: terminalsApiConfig.getCwdQueryKey(session),
    retry: false,
    gcTime: 0,
    meta: { persist: false },
    ...props,
  });
}

function useGetTerminalFiles(
  session: TerminalSession,
  directory: string,
  props?: Partial<UseQueryOptions<Array<TerminalFile>, AxiosError<ApiErrorData>>>,
): UseQueryResult<Array<TerminalFile>, AxiosError<ApiErrorData>> {
  return useQuery<Array<TerminalFile>, AxiosError<ApiErrorData>>({
    queryFn: () => terminalsService.getFiles(session, directory),
    queryKey: terminalsApiConfig.getFilesQueryKey(session, directory),
    retry: false,
    gcTime: 0,
    meta: { persist: false },
    ...props,
  });
}

function useGetTerminalFileContent(
  session: TerminalSession,
  path: string,
): UseQueryResult<string, AxiosError<ApiErrorData>> {
  return useQuery<string, AxiosError<ApiErrorData>>({
    queryFn: () => terminalsService.getFileContent(session, path),
    queryKey: terminalsApiConfig.getFileContentQueryKey(session, path),
    retry: false,
    // NOTE: A text file can be up to 1 MB; its text leaves memory as soon as the viewer closes.
    gcTime: 0,
    meta: { persist: false },
  });
}

export const terminalsApi = {
  useGetTerminals,
  useGetTerminalCwd,
  useGetTerminalFiles,
  useGetTerminalFileContent,
};
