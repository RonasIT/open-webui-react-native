import { useQuery, UseQueryOptions, UseQueryResult } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { ApiErrorData } from '@open-webui-react-native/shared/data-access/api-client';
import { terminalsApiConfig } from './config';
import { Terminal } from './models';
import { terminalsService } from './service';

function useGetTerminals(
  props?: Partial<UseQueryOptions<Array<Terminal>, AxiosError<ApiErrorData>>>,
): UseQueryResult<Array<Terminal>, AxiosError<ApiErrorData>> {
  return useQuery<Array<Terminal>, AxiosError<ApiErrorData>>({
    queryFn: terminalsService.getTerminals,
    queryKey: terminalsApiConfig.getTerminalsQueryKey,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: false,
    ...props,
  });
}

export const terminalsApi = {
  useGetTerminals,
};
