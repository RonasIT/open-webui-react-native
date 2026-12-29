import { useMutation, UseMutationOptions, UseMutationResult, useQuery, UseQueryResult } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import {
  ApiErrorData,
  checkSession,
  ExchangeSsoSignInCodeParams,
  getApiService,
  PendingSsoSignIn,
  RequestOptions,
  sessionService,
} from '@open-webui-react-native/shared/data-access/api-client';
import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { authApiConfig } from './config';
import { SignInRequest, SignInWithLdapRequest, UpdatePasswordRequest, UpdateProfileRequest } from './models';
import { SignInResponse } from './models/sign-in-response';
import { authService } from './service';

function useSignInWithEmailPassword(
  props: UseMutationOptions<SignInResponse, AxiosError<ApiErrorData>, SignInRequest>,
): UseMutationResult<SignInResponse, AxiosError<ApiErrorData>, SignInRequest> {
  return useMutation<SignInResponse, AxiosError<ApiErrorData>, SignInRequest>({
    mutationFn: authService.signInWithEmailPassword,
    ...props,
  });
}

function useSignInWithLdap(
  props: UseMutationOptions<SignInResponse, AxiosError<ApiErrorData>, SignInWithLdapRequest>,
): UseMutationResult<SignInResponse, AxiosError<ApiErrorData>, SignInWithLdapRequest> {
  return useMutation<SignInResponse, AxiosError<ApiErrorData>, SignInWithLdapRequest>({
    mutationFn: authService.signInWithLdap,
    ...props,
  });
}

function useStartSsoSignIn(): UseMutationResult<PendingSsoSignIn, AxiosError<ApiErrorData>, void> {
  return useMutation<PendingSsoSignIn, AxiosError<ApiErrorData>, void>({
    mutationFn: () => sessionService.startSsoSignIn(),
  });
}

function useExchangeSsoSignInCode(): UseMutationResult<string, AxiosError<ApiErrorData>, ExchangeSsoSignInCodeParams> {
  return useMutation<string, AxiosError<ApiErrorData>, ExchangeSsoSignInCodeParams>({
    mutationFn: (params) => sessionService.exchangeSsoSignInCode(params),
  });
}

// NOTE: Resolves to false only for an expired session, and the 401 behind it starts the sign-out.
function useCheckSession(): UseMutationResult<boolean, AxiosError<ApiErrorData>, void> {
  return useMutation<boolean, AxiosError<ApiErrorData>, void>({
    mutationFn: () => checkSession(getApiService()),
    // NOTE: A paused mutation would never settle; without a connection the check answers that the session is kept.
    networkMode: 'always',
  });
}

function useGetProfile(requestOptions?: RequestOptions): UseQueryResult<SignInResponse, AxiosError> {
  return useQuery<SignInResponse, AxiosError>({
    queryFn: () => authService.getProfile(requestOptions),
    queryKey: authApiConfig.getProfileQueryKey,
    // NOTE: `online` would never run the query while offline, so the local database would not be read.
    networkMode: 'offlineFirst',
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

function useUpdateProfile(
  props?: UseMutationOptions<UpdateProfileRequest, AxiosError<ApiErrorData>, UpdateProfileRequest>,
): UseMutationResult<UpdateProfileRequest, AxiosError<ApiErrorData>, UpdateProfileRequest> {
  return useMutation<UpdateProfileRequest, AxiosError<ApiErrorData>, UpdateProfileRequest>({
    mutationFn: (request) => authService.updateProfile(request),
    onSuccess: (request) => {
      queryClient.setQueryData<SignInResponse>(authApiConfig.getProfileQueryKey, (profile) =>
        profile
          ? new SignInResponse({ ...profile, name: request.name, profileImageUrl: request.profileImageUrl })
          : profile,
      );
    },
    ...props,
  });
}

function useUpdatePassword(
  props?: UseMutationOptions<void, AxiosError<ApiErrorData>, UpdatePasswordRequest>,
): UseMutationResult<void, AxiosError<ApiErrorData>, UpdatePasswordRequest> {
  return useMutation<void, AxiosError<ApiErrorData>, UpdatePasswordRequest>({
    mutationFn: authService.updatePassword,
    ...props,
  });
}

export const authApi = {
  useSignInWithEmailPassword,
  useSignInWithLdap,
  useStartSsoSignIn,
  useExchangeSsoSignInCode,
  useCheckSession,
  useGetProfile,
  useUpdateProfile,
  useUpdatePassword,
};
