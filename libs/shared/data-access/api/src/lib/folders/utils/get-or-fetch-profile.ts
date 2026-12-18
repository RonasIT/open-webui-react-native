import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { authApiConfig } from '../../auth/config';
import { SignInResponse } from '../../auth/models';
import { authService } from '../../auth/service';

// NOTE: Own and shared folders are told apart by the profile's id, so the profile is loaded when not cached;
// `offlineFirst` as in `useGetProfile`: `online` would pause offline instead of reading the local database.
export const getOrFetchProfile = (): Promise<SignInResponse> => {
  return queryClient.ensureQueryData({
    queryKey: authApiConfig.getProfileQueryKey,
    queryFn: () => authService.getProfile(),
    networkMode: 'offlineFirst',
  });
};
