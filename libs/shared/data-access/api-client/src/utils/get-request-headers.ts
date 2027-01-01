import { authState$, toRequestHeaders } from '@open-webui-react-native/shared/data-access/auth';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { getApiUrl, isRequestToServer } from '@open-webui-react-native/shared/utils/config';

// NOTE: Headers go only to our server: the saved one, or the one the Access pass or the custom headers belong to
// before it is saved.
export const getRequestHeaders = (requestUrl: string): Record<string, string> | undefined => {
  const accessPass = authState$.accessPass.get();
  const customHeaders = authState$.customHeaders.get();
  const isSavedServer = isRequestToServer(requestUrl, getApiUrl());
  const isAccessPassServer = isRequestToServer(requestUrl, accessPass?.serverUrl);
  const isCustomHeadersServer = isRequestToServer(requestUrl, customHeaders.serverUrl);

  if (!isSavedServer && !isAccessPassServer && !isCustomHeadersServer) {
    return undefined;
  }

  // NOTE: Set first, so a header the app sets itself is never replaced by one the person entered.
  const headers: Record<string, string> = isCustomHeadersServer ? toRequestHeaders(customHeaders.headers) : {};

  // NOTE: With this header Cloudflare Access answers 401 instead of a redirect the device follows to its login page.
  headers['X-Requested-With'] = 'XMLHttpRequest';
  const token = appStorageService.token.get();

  if (token && isSavedServer) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (accessPass && isAccessPassServer) {
    headers.Cookie = `CF_Authorization=${accessPass.value}`;
  }

  return headers;
};
