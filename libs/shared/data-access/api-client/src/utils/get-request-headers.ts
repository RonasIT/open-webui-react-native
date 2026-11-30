import { authState$ } from '@open-webui-react-native/shared/data-access/auth';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { getApiUrl } from '@open-webui-react-native/shared/utils/config';

// NOTE: Scheme and port belong to the server. `http://` on the same name is another origin and must not get the token.
const readOrigin = (url: string): string | undefined => {
  try {
    const { origin } = new URL(url);

    return origin === 'null' ? undefined : origin;
  } catch {
    return undefined;
  }
};

// NOTE: Headers go only to our server: the saved one, or the one the Access pass or the custom headers belong to
// before it is saved.
export const getRequestHeaders = (requestUrl: string): Record<string, string> | undefined => {
  const requestOrigin = readOrigin(requestUrl);
  const accessPass = authState$.accessPass.get();
  const customHeaders = authState$.customHeaders.get();
  const isSavedServer = !!requestOrigin && requestOrigin === readOrigin(getApiUrl());
  const isAccessPassServer = !!requestOrigin && !!accessPass && requestOrigin === readOrigin(accessPass.serverUrl);
  const isCustomHeadersServer =
    !!requestOrigin && !!customHeaders.serverUrl && requestOrigin === readOrigin(customHeaders.serverUrl);

  if (!isSavedServer && !isAccessPassServer && !isCustomHeadersServer) {
    return undefined;
  }

  const headers: Record<string, string> = {};

  // NOTE: Set first, so a header the app sets itself is never replaced by one the person entered.
  if (isCustomHeadersServer) {
    customHeaders.headers.forEach(({ name, value }) => {
      headers[name] = value;
    });
  }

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
