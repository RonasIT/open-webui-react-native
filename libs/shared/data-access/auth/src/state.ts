import { Observable, observable } from '@legendapp/state';
import { cookieService } from '@open-webui-react-native/shared/data-access/cookie';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { isSameServer } from '@open-webui-react-native/shared/utils/config';
import { readSavedCustomHeaders } from './utils/read-saved-custom-headers';

export interface AccessPass {
  serverUrl: string;
  value: string;
}

export interface CustomHeader {
  name: string;
  value: string;
}

export interface CustomHeadersState {
  // NOTE: The address the headers are bound to; null only when there are no headers. A set is stored with its address
  // as soon as it is saved, so it is never sent to another server.
  serverUrl: string | null;
  headers: Array<CustomHeader>;
}

interface AuthState {
  isAuthenticated: boolean;
  isUnauthorized: boolean;
  // NOTE: Cloudflare Access stopped taking the pass while the Open WebUI session is kept.
  isAccessPassExpired: boolean;
  // NOTE: The proxy stopped taking the custom headers while the Open WebUI session is kept.
  isCustomHeadersRejected: boolean;
  // NOTE: The Cloudflare Access pass (`CF_Authorization`) with the server it was issued for. It is saved as soon as
  // the sign-in WebView hands it over, even before the server is saved, and goes only to that server's origin.
  accessPass: AccessPass | null;
  customHeaders: CustomHeadersState;
  logout: () => void;
  signIn: (token: string) => void;
  setAccessPass: (accessPass: AccessPass) => void;
  clearAccessPass: () => void;
  saveCustomHeaders: (serverUrl: string, headers: Array<CustomHeader>) => void;
  selectServer: (serverUrl: string) => void;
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

// NOTE: Default and cleared custom headers: no server and none to send on the wire.
const emptyCustomHeaders: CustomHeadersState = { serverUrl: null, headers: [] };

// NOTE: A saved set is stored with its server address, so the app remembers where it belongs after a restart.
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
  isCustomHeadersRejected: false,
  accessPass: readSavedAccessPass(),
  customHeaders: readSavedCustomHeaders() ?? emptyCustomHeaders,
  logout: () => {
    appStorageService.token.set(null);
    authState$.isAuthenticated.set(false);
    authState$.isUnauthorized.set(false);
    authState$.isAccessPassExpired.set(false);
    authState$.isCustomHeadersRejected.set(false);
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

    persistCustomHeaders({ serverUrl, headers });
  },
  // NOTE: Called whenever the person picks a server, once its check passes. The Access pass and the custom headers
  // of another server are dropped, so coming back asks for them again.
  selectServer: (serverUrl) => {
    const accessPass = authState$.accessPass.get();
    const { serverUrl: boundServerUrl, headers } = authState$.customHeaders.get();

    if (accessPass && !isSameServer(accessPass.serverUrl, serverUrl)) {
      authState$.clearAccessPass();
    }

    if (boundServerUrl && !isSameServer(boundServerUrl, serverUrl)) {
      authState$.clearCustomHeaders();
    } else if (boundServerUrl && boundServerUrl !== serverUrl) {
      // NOTE: The headers follow the selected address, so a restart restores the address the person last connected
      // to, not an alias the headers were entered with.
      persistCustomHeaders({ serverUrl, headers });
    }
  },
  clearCustomHeaders: () => persistCustomHeaders(emptyCustomHeaders),
});
