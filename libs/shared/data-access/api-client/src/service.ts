import { ApiService } from '@ronas-it/axios-api-client';
import { i18n } from '@ronas-it/react-native-common-modules/i18n';
import axios, { AxiosError, AxiosHeaders, HttpStatusCode, InternalAxiosRequestConfig } from 'axios';
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';
import { UserRole } from '@open-webui-react-native/shared/data-access/common';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { getApiUrl } from '@open-webui-react-native/shared/utils/config';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { apiConfig } from './config';
import {
  errorCatcherInterceptor,
  getErrorMessage,
  profileNotFoundInterceptor,
  requestHeadersInterceptor,
  sentryErrorCatcherInterceptor,
  sessionRenewalInterceptor,
  unauthorizedInterceptor,
} from './interceptors';
import { sessionService } from './session';
import { ApiErrorData } from './types';
import { isCloudflareAccessError } from './utils/is-cloudflare-access-error';
import { isCurrentCustomHeadersRejection, isCustomHeadersRejection } from './utils/is-custom-headers-rejection';
import { showProxyRejectionNotice } from './utils/proxy-rejection-notice';

const apiServiceCache = new Map<string, ApiService>();

let sessionCheck: Promise<boolean> | null = null;

// NOTE: Concurrent 401s share one profile request. A 401 from it logs out on its own; on a network error or an
// expired Access pass the session is kept.
export const checkSession = (service: ApiService): Promise<boolean> => {
  sessionCheck ??= service
    .get<{ role?: UserRole }>('v1/auths/', { skipToast: true }, { timeout: apiConfig.initRequestTimeout })
    .then(({ role }) => {
      authState$.isCustomHeadersRejected.set(false);

      return role !== UserRole.PENDING;
    })
    .catch(
      (error: AxiosError) =>
        isCloudflareAccessError(error) ||
        isCustomHeadersRejection(error) ||
        error.response?.status !== HttpStatusCode.Unauthorized,
    )
    .finally(() => {
      sessionCheck = null;
    });

  return sessionCheck;
};

const onSessionExpired = (): void => {
  if (authState$.isUnauthorized.get()) {
    return;
  }

  authState$.isUnauthorized.set(true);
  ToastService.showError(i18n.t('SHARED.API_ERRORS.TEXT_YOUR_SESSION_HAS_EXPIRED'));
};

// NOTE: A request sent with an older pass may come back after the person passed Access again: it must not reopen the sheet.
const onAccessPassExpired = (error: AxiosError): void => {
  const accessPass = authState$.accessPass.get();
  const sentCookie = AxiosHeaders.from(error.config?.headers).get('Cookie');

  if (accessPass && sentCookie !== `CF_Authorization=${accessPass.value}`) {
    return;
  }

  authState$.isAccessPassExpired.set(true);
};

// NOTE: A request sent with older headers may come back after the person saved new ones: it must not reopen the sheet.
const onCustomHeadersRejected = (error: AxiosError): void => {
  if (!isCurrentCustomHeadersRejection(error)) {
    return;
  }

  authState$.isCustomHeadersRejected.set(true);
};

const readBearerToken = (config: InternalAxiosRequestConfig): string | undefined =>
  AxiosHeaders.from(config.headers)
    .get('Authorization')
    ?.toString()
    .replace(/^Bearer /, '');

const setupInterceptors = (service: ApiService, apiUrl: string): void => {
  service.useInterceptors({
    // NOTE: Axios runs request interceptors last registered first: the renewal runs before the headers take the token.
    request: [[requestHeadersInterceptor(apiUrl)], [sessionRenewalInterceptor(() => sessionService.renewIfExpiring())]],
    response: [
      [null, sentryErrorCatcherInterceptor()],
      [
        null,
        unauthorizedInterceptor({
          publicEndpoints: apiConfig.auth.unauthorizedRoutes,
          hasToken: () => Boolean(appStorageService.token.get()),
          renewAfterUnauthorized: (config) => sessionService.renewAfterUnauthorized(readBearerToken(config)),
          // NOTE: Plain axios, so a failed retry is reported once, by the interceptors after this one.
          retry: (config) => axios.request(requestHeadersInterceptor(apiUrl)(config)),
          checkSession: () => checkSession(service),
          onSessionExpired,
          onAccessPassExpired,
          onCustomHeadersRejected,
          onError: ({ response }: AxiosError<ApiErrorData>) => {
            ToastService.showError(getErrorMessage(response?.data, response?.status));
          },
        }),
      ],
      [null, profileNotFoundInterceptor()],
      [
        null,
        errorCatcherInterceptor({
          onError: (error: string) => {
            ToastService.showError(error);
          },
          onProxyRejection: showProxyRejectionNotice,
        }),
      ],
    ],
  });
};

export const getApiService = (url?: string): ApiService => {
  const apiUrl = url || `${getApiUrl()}/api/`;

  if (apiServiceCache.has(apiUrl)) {
    return apiServiceCache.get(apiUrl)!;
  }

  // NOTE: Without `withCredentials: false` React Native adds the native jar's cookies, and a stale `CF_Authorization`
  // there breaks Access. `X-Requested-With` is set here too, since a URL check reaches a server that is not saved yet.
  const service = new ApiService(apiUrl, {
    withCredentials: false,
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  setupInterceptors(service, apiUrl);
  apiServiceCache.set(apiUrl, service);

  return service;
};
