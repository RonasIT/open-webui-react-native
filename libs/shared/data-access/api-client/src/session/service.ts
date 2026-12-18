import axios, { HttpStatusCode, isAxiosError } from 'axios';
import { plainToInstance } from 'class-transformer';
import { randomUUID } from 'expo-crypto';
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { getApiUrl } from '@open-webui-react-native/shared/utils/config';
import { apiConfig } from '../config';
import { getRequestHeaders } from '../utils/get-request-headers';
import { sessionConfig } from './config';
import { SessionCredentials } from './models';
import { readTokenExpiry } from './utils/read-token-expiry';

type SessionRenewalListener = (token: string) => void;

const getSecondsLeft = (token: string): number => (readTokenExpiry(token) ?? Infinity) - Date.now() / 1000;

// NOTE: Not through the api-client's interceptors: a renewal must not start another renewal on its own 401, and the
// caller decides what a failure means. `withCredentials: false` keeps the native jar's cookies out, as in the api-client.
const postSessionRequest = async (route: string, body: object): Promise<SessionCredentials> => {
  const url = `${getApiUrl()}/api/${route}`;
  const { data } = await axios.post(url, body, {
    headers: getRequestHeaders(url),
    withCredentials: false,
    timeout: apiConfig.initRequestTimeout,
  });

  return plainToInstance(SessionCredentials, data);
};

// NOTE: Open WebUI 0.14.2+ gives an app a 15-minute token at sign-in and renews only a session the app asks for
// (`POST v1/auths/sessions`) with a one-time refresh token. Older servers give a token for weeks: nothing changes there.
class SessionService {
  private _renewal: Promise<boolean> | null = null;
  private _renewalTimer: ReturnType<typeof setTimeout> | null = null;
  private _listeners = new Set<SessionRenewalListener>();

  // NOTE: Open WebUI asks for a recent sign-in to start a renewable session, so it is asked right after the sign-in.
  public async signIn(token: string): Promise<void> {
    appStorageService.token.set(token);

    if (getSecondsLeft(token) < sessionConfig.shortLivedTokenSeconds) {
      await this.startRenewableSession();
    }

    authState$.signIn(appStorageService.token.get() ?? token);
  }

  // NOTE: Called on app start with a saved token.
  public resume(): void {
    if (appStorageService.refreshToken.get()) {
      this.scheduleRenewal();
    }
  }

  public subscribe(listener: SessionRenewalListener): () => void {
    this._listeners.add(listener);

    return () => this._listeners.delete(listener);
  }

  // NOTE: Concurrent callers share one renewal. Renews only a token that has expired or is about to: a 401 with a
  // valid token is about the request, not the session. False when the session cannot be renewed.
  public renewExpiredSession(): Promise<boolean> {
    const token = appStorageService.token.get();

    if (!token || getSecondsLeft(token) > sessionConfig.renewBeforeExpirySeconds) {
      return Promise.resolve(false);
    }

    return this.renew();
  }

  private renew(): Promise<boolean> {
    this._renewal ??= this.runRenewal().finally(() => {
      this._renewal = null;
    });

    return this._renewal;
  }

  private async runRenewal(): Promise<boolean> {
    const refreshToken = appStorageService.refreshToken.get();

    if (!refreshToken) {
      return false;
    }

    const requestId = appStorageService.refreshRequestId.get() ?? randomUUID();
    appStorageService.refreshRequestId.set(requestId);

    try {
      const credentials = await postSessionRequest(sessionConfig.refreshRoute, {
        refresh_token: refreshToken,
        request_id: requestId,
      });

      // NOTE: The person may have signed out while the request was in flight.
      if (appStorageService.refreshToken.get() !== refreshToken) {
        return false;
      }

      this.saveCredentials(credentials);

      return true;
    } catch (error) {
      // NOTE: Only the server's "no" ends the session; on a lost answer the same id is sent again next time.
      if (isAxiosError(error) && error.response?.status === HttpStatusCode.Unauthorized) {
        appStorageService.refreshToken.remove();
        appStorageService.refreshRequestId.remove();
      }

      return false;
    }
  }

  // NOTE: Without it the person stays signed in only until the sign-in token expires. A server before 0.14.0 has no
  // such endpoint, and 0.14.2+ refuses it when sessions for apps are off: the sign-in token is kept as it is.
  private async startRenewableSession(): Promise<void> {
    try {
      this.saveCredentials(await postSessionRequest(sessionConfig.route, { name: sessionConfig.name }));
    } catch {
      // NOTE: Nothing to do: the sign-in token works until it expires.
    }
  }

  private saveCredentials({ token, refreshToken }: SessionCredentials): void {
    if (!token || !refreshToken) {
      return;
    }

    appStorageService.token.set(token);
    appStorageService.refreshToken.set(refreshToken);
    appStorageService.refreshRequestId.remove();
    this.scheduleRenewal();
    this._listeners.forEach((listener) => listener(token));
  }

  // NOTE: The live connection keeps its token until the server drops it at expiry, so the token is renewed before then.
  private scheduleRenewal(): void {
    const token = appStorageService.token.get();

    if (this._renewalTimer) {
      clearTimeout(this._renewalTimer);
    }

    if (!token) {
      return;
    }

    const delaySeconds = Math.max(getSecondsLeft(token) - sessionConfig.renewBeforeExpirySeconds, 0);
    this._renewalTimer = setTimeout(() => {
      this._renewalTimer = null;
      void this.renew();
    }, delaySeconds * 1000);
  }
}

export const sessionService = new SessionService();
