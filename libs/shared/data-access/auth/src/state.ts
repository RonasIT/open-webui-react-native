import { Observable, observable } from '@legendapp/state';
import { cookieService } from '@open-webui-react-native/shared/data-access/cookie';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';

export interface AccessPass {
  serverUrl: string;
  value: string;
}

export interface CustomHeader {
  name: string;
  value: string;
}

export interface CustomHeadersState {
  // NOTE: Null while the person is still connecting: the headers are what they entered for the address in the field,
  // and the server check binds them to the server once it passes. Only a bound set is sent with every request.
  serverUrl: string | null;
  headers: Array<CustomHeader>;
}

interface AuthState {
  isAuthenticated: boolean;
  isUnauthorized: boolean;
  // NOTE: Cloudflare Access stopped taking the pass while the Open WebUI session is kept.
  isAccessPassExpired: boolean;
  // NOTE: The Cloudflare Access pass (`CF_Authorization`) with the server it was issued for. It is saved as soon as
  // the sign-in WebView hands it over, even before the server is saved, and goes only to that server's origin.
  accessPass: AccessPass | null;
  customHeaders: CustomHeadersState;
  logout: () => void;
  signIn: (token: string) => void;
  setAccessPass: (accessPass: AccessPass) => void;
  clearAccessPass: () => void;
  saveCustomHeaders: (serverUrl: string, headers: Array<CustomHeader>) => void;
  bindCustomHeaders: (serverUrl: string) => void;
  clearCustomHeaders: () => void;
}

const readSavedAccessPass = (): AccessPass | null => {
  try {
    const accessPass = JSON.parse(appStorageService.accessPass.get() ?? 'null');

    return accessPass?.serverUrl && accessPass?.value ? accessPass : null;
  } catch {
    return null;
  }
};

const emptyCustomHeaders: CustomHeadersState = { serverUrl: null, headers: [] };

const isCustomHeader = (header: unknown): header is CustomHeader =>
  typeof (header as CustomHeader)?.name === 'string' && typeof (header as CustomHeader)?.value === 'string';

const readSavedCustomHeaders = (): CustomHeadersState => {
  try {
    const { serverUrl, headers } = JSON.parse(appStorageService.customHeaders.get() ?? 'null') ?? {};

    return Array.isArray(headers) && headers.every(isCustomHeader)
      ? { serverUrl: typeof serverUrl === 'string' ? serverUrl : null, headers }
      : emptyCustomHeaders;
  } catch {
    return emptyCustomHeaders;
  }
};

// NOTE: Only a set bound to a server is stored. The entered ones stay in memory, so headers typed for one address
// are not applied to whatever address the person connects to after the app restarts.
const persistCustomHeaders = (customHeaders: CustomHeadersState): void => {
  if (customHeaders.serverUrl) {
    appStorageService.customHeaders.set(JSON.stringify(customHeaders));
  } else {
    appStorageService.customHeaders.remove();
  }

  authState$.customHeaders.set(customHeaders);
};

export const authState$: Observable<AuthState> = observable<AuthState>({
  isAuthenticated: false,
  isUnauthorized: false,
  isAccessPassExpired: false,
  accessPass: readSavedAccessPass(),
  customHeaders: readSavedCustomHeaders(),
  logout: () => {
    appStorageService.token.set(null);
    authState$.isAuthenticated.set(false);
    authState$.isUnauthorized.set(false);
    authState$.isAccessPassExpired.set(false);
  },
  signIn: (token) => {
    appStorageService.token.set(token);
    authState$.isAuthenticated.set(true);
  },
  setAccessPass: (accessPass) => {
    appStorageService.accessPass.set(JSON.stringify(accessPass));
    authState$.accessPass.set(accessPass);
  },
  // NOTE: Also wipes the Cloudflare sign-in session the WebView keeps, so the next person has to pass Access again.
  clearAccessPass: () => {
    appStorageService.accessPass.remove();
    authState$.accessPass.set(null);
    cookieService.clearWebViewSession();
  },
  // NOTE: Headers entered for another server do not carry over: the new list replaces them.
  saveCustomHeaders: (serverUrl, headers) => {
    if (!headers.length) {
      authState$.clearCustomHeaders();

      return;
    }

    const boundServerUrl = authState$.customHeaders.serverUrl.get();
    persistCustomHeaders({ serverUrl: boundServerUrl === serverUrl ? boundServerUrl : null, headers });
  },
  // NOTE: Called once the server check passes: the entered headers become this server's, and the ones of another
  // server are dropped with it.
  bindCustomHeaders: (serverUrl) => {
    const { serverUrl: boundServerUrl, headers } = authState$.customHeaders.get();

    if (boundServerUrl && boundServerUrl !== serverUrl) {
      authState$.clearCustomHeaders();
    } else if (!boundServerUrl && headers.length) {
      persistCustomHeaders({ serverUrl, headers });
    }
  },
  clearCustomHeaders: () => persistCustomHeaders(emptyCustomHeaders),
});
