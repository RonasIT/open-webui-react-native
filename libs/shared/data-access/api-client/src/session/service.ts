import axios, { HttpStatusCode, isAxiosError } from 'axios';
import { ClassConstructor, instanceToPlain, plainToInstance } from 'class-transformer';
import { randomUUID } from 'expo-crypto';
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { getApiUrl } from '@open-webui-react-native/shared/utils/config';
import { apiConfig } from '../config';
import { getRequestHeaders } from '../utils/get-request-headers';
import { sessionApiConfig } from './config';
import {
  CreateSessionRequest,
  ExchangeSignInCodeRequest,
  RefreshSessionRequest,
  SessionTokensResponse,
  StartSignInRequest,
  StartSignInResponse,
} from './models';
import { ExchangeSsoSignInCodeParams, PendingSsoSignIn } from './types';
import { createSignInSecrets } from './utils/create-sign-in-secrets';
import { readTokenClaim } from './utils/read-token-claim';

type SessionRenewalListener = (token: string) => void;

// NOTE: Not through the api-client's interceptors: a renewal must not start another renewal on its own 401, and the
// caller decides what a failure means. `withCredentials: false` keeps the native jar's cookies out, as in the api-client.
const postSessionRequest = async <T>(route: string, request: object, response: ClassConstructor<T>): Promise<T> => {
  const url = `${getApiUrl()}/api/${route}`;
  const { data } = await axios.post<object>(url, instanceToPlain(request), {
    headers: getRequestHeaders(url),
    withCredentials: false,
    timeout: apiConfig.initRequestTimeout,
  });

  return plainToInstance(response, data, {
    excludeExtraneousValues: true,
    enableImplicitConversion: true,
  });
};

const getSecondsLeft = (): number => Number(appStorageService.tokenExpiresAt.get() ?? Infinity) - Date.now() / 1000;

// NOTE: Open WebUI 0.14.2+ gives an app a 15-minute token at sign-in and renews only a session the app asks for
// (`POST v1/auths/sessions`) with a one-time refresh token. 0.13.1–0.14.1 answer the same way with a 4-week token;
// older servers have no such endpoint and keep their sign-in token.
class SessionService {
  private _renewal: Promise<boolean> | null = null;
  private _renewalTimer: ReturnType<typeof setTimeout> | null = null;
  private _listeners = new Set<SessionRenewalListener>();

  // NOTE: Open WebUI asks for a sign-in less than 5 minutes old to start a renewable session, so it is asked here.
  public async signIn(token: string): Promise<void> {
    appStorageService.token.set(token);
    await this.startRenewableSession();
    authState$.signIn(appStorageService.token.get() ?? token);
  }

  // NOTE: Open WebUI 0.13.1+ signs an app in through SSO with a sign-in request: the person signs in at the provider
  // and approves the app on the server's page, which then hands a one-time code to `redirectUri`.
  public async startSsoSignIn(): Promise<PendingSsoSignIn> {
    const { state, codeVerifier, codeChallenge } = await createSignInSecrets();
    const { sessionId } = await postSessionRequest(
      sessionApiConfig.signInRequestRoute,
      new StartSignInRequest({ name: sessionApiConfig.name, redirectUri: sessionApiConfig.redirectUri, state, codeChallenge }),
      StartSignInResponse,
    );

    return { sessionId, state, codeVerifier };
  }

  // NOTE: Saves the renewable session and returns its token; the caller still checks the token and signs the person in.
  public async exchangeSsoSignInCode({ pendingSignIn, redirectUrl }: ExchangeSsoSignInCodeParams): Promise<string> {
    const { sessionId, state, codeVerifier } = pendingSignIn;
    const params = new URL(redirectUrl).searchParams;
    const code = params.get('code');

    if (!code || params.get('state') !== state) {
      throw new Error('The SSO sign-in answer has no code or belongs to another request.');
    }

    const response = await postSessionRequest(
      sessionApiConfig.exchangeRoute,
      new ExchangeSignInCodeRequest({
        sessionId,
        code,
        codeVerifier,
        redirectUri: sessionApiConfig.redirectUri,
      }),
      SessionTokensResponse,
    );
    this.saveSessionTokens(response);

    return response.token;
  }

  public resume(): void {
    if (appStorageService.refreshToken.get()) {
      this.scheduleRenewal();
    }
  }

  public clear(): void {
    this.cancelRenewal();
    this._renewal = null;
    appStorageService.refreshToken.remove();
    appStorageService.refreshRequestId.remove();
    appStorageService.tokenExpiresAt.remove();
  }

  public subscribe(listener: SessionRenewalListener): () => void {
    this._listeners.add(listener);

    return () => this._listeners.delete(listener);
  }

  public async renewIfExpiring(): Promise<void> {
    if (appStorageService.refreshToken.get() && getSecondsLeft() <= sessionApiConfig.renewBeforeExpirySeconds) {
      await this.renew();
    }
  }

  // NOTE: True when the request can be sent again with a newer token. The token it was sent with decides, not the
  // clock: a device clock behind the server's still sees a token the server has expired as valid.
  public async renewAfterUnauthorized(sentToken: string | undefined): Promise<boolean> {
    const token = appStorageService.token.get();

    if (!appStorageService.refreshToken.get() || !sentToken) {
      return false;
    }

    return token !== sentToken || (await this.renew());
  }

  private async renew(): Promise<boolean> {
    this._renewal ??= this.runRenewal();

    try {
      return await this._renewal;
    } finally {
      this._renewal = null;
    }
  }

  private async runRenewal(): Promise<boolean> {
    const refreshToken = appStorageService.refreshToken.get();

    if (!refreshToken) {
      return false;
    }

    const requestId = appStorageService.refreshRequestId.get() ?? randomUUID();
    appStorageService.refreshRequestId.set(requestId);

    try {
      const response = await postSessionRequest(
        sessionApiConfig.refreshRoute,
        new RefreshSessionRequest({ refreshToken, requestId }),
        SessionTokensResponse,
      );

      // NOTE: The person may have signed out, or signed in again, while the request was in flight.
      if (appStorageService.refreshToken.get() !== refreshToken) {
        return false;
      }

      this.saveSessionTokens(response);

      return true;
    } catch (error) {
      // NOTE: Only the server's "no" to this very token ends the session; on a lost answer the same id is sent again.
      if (
        isAxiosError(error) &&
        error.response?.status === HttpStatusCode.Unauthorized &&
        appStorageService.refreshToken.get() === refreshToken
      ) {
        this.clear();
      }

      return false;
    }
  }

  private async startRenewableSession(): Promise<void> {
    try {
      this.saveSessionTokens(
        await postSessionRequest(
          sessionApiConfig.route,
          new CreateSessionRequest({ name: sessionApiConfig.name }),
          SessionTokensResponse,
        ),
      );
    } catch {
      // NOTE: The sign-in already succeeded, so a failure keeps its token: an older server has no such endpoint, and
      // 0.14.2+ refuses it when sessions for apps are off. The person is signed out when that token expires, as before.
    }
  }

  // NOTE: The lifetime comes from the server's own `exp` and `iat`, and the expiry is kept in this device's clock.
  private saveSessionTokens({ token, refreshToken }: SessionTokensResponse): void {
    const expiresAt = readTokenClaim(token, 'exp');
    const issuedAt = readTokenClaim(refreshToken, 'iat');

    if (!token || !refreshToken || !expiresAt || !issuedAt) {
      return;
    }

    appStorageService.token.set(token);
    appStorageService.refreshToken.set(refreshToken);
    appStorageService.refreshRequestId.remove();
    appStorageService.tokenExpiresAt.set(String(Date.now() / 1000 + expiresAt - issuedAt));
    this.scheduleRenewal();
    this._listeners.forEach((listener) => listener(token));
  }

  // NOTE: The live connection keeps its token until the server drops it at expiry, so the token is renewed before then.
  private scheduleRenewal(): void {
    this.cancelRenewal();
    const delaySeconds = Math.max(getSecondsLeft() - sessionApiConfig.renewBeforeExpirySeconds, 0);

    this._renewalTimer = setTimeout(() => {
      this._renewalTimer = null;
      void this.renew();
    }, delaySeconds * 1000);
  }

  private cancelRenewal(): void {
    if (this._renewalTimer) {
      clearTimeout(this._renewalTimer);
      this._renewalTimer = null;
    }
  }
}

export const sessionService = new SessionService();
