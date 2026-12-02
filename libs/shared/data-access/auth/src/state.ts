import { computed, Observable, ObservableComputed, observable } from '@legendapp/state';
import { cookieService } from '@open-webui-react-native/shared/data-access/cookie';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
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
  // NOTE: The proxy stopped taking the custom headers while the Open WebUI session is kept.
  isCustomHeadersRejected: boolean;
  // NOTE: The Cloudflare Access pass (`CF_Authorization`) with the server it was issued for. It is saved as soon as
  // the sign-in WebView hands it over, even before the server is saved, and goes only to that server's origin.
  accessPass: AccessPass | null;
  customHeaders: CustomHeadersState;
  // NOTE: One leaf for React and the socket: any change to bound server, header names, or values. Derived, not persisted.
  customHeadersSignature: ObservableComputed<string>;
  logout: () => void;
  signIn: (token: string) => void;
  setAccessPass: (accessPass: AccessPass) => void;
  clearAccessPass: () => void;
  saveCustomHeaders: (serverUrl: string, headers: Array<CustomHeader>) => void;
  selectServer: (serverUrl: string) => void;
  clearCustomHeaders: () => void;
}

export type AuthState$ = Observable<AuthState>;

const readSavedAccessPass = (): AccessPass | null => {
  try {
    const accessPass = JSON.parse(appStorageService.accessPass.get() ?? 'null');

    return accessPass?.serverUrl && accessPass?.value ? accessPass : null;
  } catch {
    return null;
  }
};

// NOTE: Default and cleared custom headers: not bound to a server yet, none to send on the wire.
const emptyCustomHeaders: CustomHeadersState = { serverUrl: null, headers: [] };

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

export const authState$: AuthState$ = observable({
  isAuthenticated: false,
  isUnauthorized: false,
  isAccessPassExpired: false,
  isCustomHeadersRejected: false,
  accessPass: readSavedAccessPass(),
  customHeaders: readSavedCustomHeaders() ?? emptyCustomHeaders,
  customHeadersSignature: computed(() => JSON.stringify(authState$.customHeaders.get())),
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

    const boundServerUrl = authState$.customHeaders.serverUrl.get();
    persistCustomHeaders({ serverUrl: boundServerUrl === serverUrl ? boundServerUrl : null, headers });
  },
  // NOTE: Called whenever the person picks a server, once its check passes. The Access pass and the custom headers
  // of another server are dropped, so coming back asks for them again; the headers entered for this address become
  // this server's.
  selectServer: (serverUrl) => {
    const accessPass = authState$.accessPass.get();
    const { serverUrl: boundServerUrl, headers } = authState$.customHeaders.get();

    if (accessPass && accessPass.serverUrl !== serverUrl) {
      authState$.clearAccessPass();
    }

    if (boundServerUrl && boundServerUrl !== serverUrl) {
      authState$.clearCustomHeaders();
    } else if (!boundServerUrl && headers.length) {
      persistCustomHeaders({ serverUrl, headers });
    }
  },
  clearCustomHeaders: () => persistCustomHeaders(emptyCustomHeaders),
}) as AuthState$;
