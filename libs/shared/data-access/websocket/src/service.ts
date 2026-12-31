import * as Sentry from '@sentry/react-native';
import { isEqual } from 'lodash-es';
import { io, Socket } from 'socket.io-client';

import { checkSession, getApiService, getRequestHeaders } from '@open-webui-react-native/shared/data-access/api-client';
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';
import { cookieService } from '@open-webui-react-native/shared/data-access/cookie';
import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { getApiUrl } from '@open-webui-react-native/shared/utils/config';
import { webSocketConfig } from './config';
import { SocketState, WebSocketEventName } from './enums';

type SocketEventListener = {
  queryKey: string;
  callback: (...args: Array<any>) => void;
};

// NOTE: `description` is the HTTP status for a failed polling request, otherwise an event or an error object.
type SocketConnectError = Error & { description?: unknown; context?: unknown };

const MAX_RESPONSE_BODY_LENGTH = 200;

// NOTE: What the server said to the failed polling request: socket.io answers 400 with a short JSON body that
// tells why (e.g. an unknown session id). Any other body (a proxy's or Cloudflare's HTML page) may carry the
// server address, so only its length and content type are kept (ADR 0003).
const getFailedResponseDetails = (context: unknown): Record<string, unknown> => {
  const { responseText, getResponseHeader } = (context ?? {}) as Partial<XMLHttpRequest>;
  const body = typeof responseText === 'string' ? responseText : '';

  return {
    responseContentType: getResponseHeader?.call(context, 'content-type') ?? undefined,
    responseLength: body.length,
    responseBody: body.startsWith('{') ? body.slice(0, MAX_RESPONSE_BODY_LENGTH) : undefined,
  };
};

export class SocketService {
  private _socket: Socket | null = null;
  private _listeners: Record<string, Array<SocketEventListener>> = {};
  private _socketSessionId = '';
  private _heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private _isSessionChecked = false;
  private _isConnectErrorReported = false;
  private _reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private _reconnectAttempts = 0;
  private _isWaitingForAccessPass = false;

  public init(onConnect: () => void, onDisconnect: () => void): void {
    if (this._socket) return;

    this._socket = io(getApiUrl(), {
      path: webSocketConfig.path,
      transports: webSocketConfig.transports,
      tryAllTransports: webSocketConfig.tryAllTransports,
      // NOTE: Read at every connect, so a reconnect takes the renewed token.
      auth: (callback) => callback({ token: appStorageService.token.get() }),
      extraHeaders: this.getHeaders(),
      autoConnect: false,
      reconnection: false,
    });

    this._socket.on(SocketState.CONNECT, () => {
      if (this._socket?.id) {
        this._socketSessionId = this._socket.id;
        this._isSessionChecked = false;
        this._isConnectErrorReported = false;
        this._reconnectAttempts = 0;
        this.startHeartbeat();

        if (authState$.isCustomHeadersRejected.get()) {
          authState$.isCustomHeadersRejected.set(false);
          queryClient.invalidateQueries();
        }

        onConnect();
      }
    });

    this._socket.on(SocketState.DISCONNECT, (reason: Socket.DisconnectReason) => {
      this._socketSessionId = '';
      this.stopHeartbeat();
      onDisconnect();

      // NOTE: A close by this app is not retried.
      if (reason === 'io client disconnect') {
        return;
      }

      // NOTE: Open WebUI also closes live sessions (a sign-out on another device, a changed password or role), so the
      // app connects again, as the web does. A revoked session still connects, so only REST tells it has ended.
      if (reason === 'io server disconnect') {
        this.checkSessionOnce();
      }

      this.scheduleReconnect();
    });

    // NOTE: The service connects again on its own, so no toast: a toast every few seconds is noise, and a server
    // that answers REST but drops the live connection (e.g. behind Cloudflare Access) still works.
    this._socket.on(SocketState.CONNECT_ERROR, (error: SocketConnectError) => {
      const proxyCredentialsNeedRenewal =
        authState$.isCustomHeadersRejected.get() || authState$.isAccessPassExpired.get();

      if (!proxyCredentialsNeedRenewal) {
        this.reportConnectError(error);
      }

      this.checkSessionOnce();
      this.scheduleReconnect();
    });

    // NOTE: A language change mounts the app again, and the chat list subscribes before `init` creates the socket.
    // Without this loop its subscription never reaches the socket and no reply arrives.
    for (const [event, listeners] of Object.entries(this._listeners)) {
      for (const { callback } of listeners) {
        this._socket.on(event, callback);
      }
    }

    void this.connect();
  }

  // NOTE: Headers are taken at connect time. A live connection keeps streaming as it is and takes them on its next
  // connect; a failing one connects again at once. The same socket keeps its event listeners.
  public reconnectWithNewHeaders(): void {
    const headers = this.getHeaders();

    if (!this._socket || isEqual(this._socket.io.opts.extraHeaders, headers)) {
      return;
    }

    this._socket.io.opts.extraHeaders = headers;
    this._isSessionChecked = false;

    if (!this._socket.connected) {
      this._socket.disconnect();
      void this.connect();
    }
  }

  // NOTE: Open WebUI checks the connection's token on every heartbeat and drops it once expired, so a live connection
  // gets the renewed one; a dropped one connects again with it.
  public applyRenewedToken(token: string): void {
    if (this._socket?.connected) {
      this._socket.emit(WebSocketEventName.USER_JOIN, { auth: { token } });
    } else if (this._socket) {
      void this.connect();
    }
  }

  // NOTE: A connect skipped while the Access pass was expired (`connect`) runs once the pass is renewed.
  public resumeAfterAccessPassRenewal(): void {
    if (this._isWaitingForAccessPass) {
      void this.connect();
    }
  }

  public disconnect(): void {
    this.stopHeartbeat();
    this.cancelReconnect();
    this._socket?.disconnect();
    this._socket = null;
    this._socketSessionId = '';
    this._listeners = {};
    this._isSessionChecked = false;
    this._reconnectAttempts = 0;
    this._isWaitingForAccessPass = false;
  }

  public subscribeToEvent(event: WebSocketEventName, listener: SocketEventListener): void {
    if (!this._listeners[event]) {
      this._listeners[event] = [];
    }

    if (this._listeners[event].some((item) => item.queryKey === listener.queryKey)) {
      // If the listener already exists, do not add it again
      return;
    }

    this._listeners[event].push(listener);
    this._socket?.on(event, listener.callback);
  }

  public unsubscribeFromEvent(event: WebSocketEventName, listener: SocketEventListener): void {
    if (!this._listeners[event]) return;

    this._listeners[event] = this._listeners[event].filter((item) => item.queryKey !== listener.queryKey);
    this._socket?.off(event, listener.callback);
  }

  public get socketSessionId(): string {
    return this._socketSessionId;
  }

  // NOTE: React Native's WebSocket adds the native jar's cookies to the handshake, and one stray cookie hides the
  // Access pass from Cloudflare, so the jar is cleared first and the connect waits for it.
  // While the pass is expired nothing connects: no socket passes Access then, and on Android the jar is also the
  // store of the renewal WebView, whose sign-in a clear would wipe. `resumeAfterAccessPassRenewal` connects after it.
  private async connect(): Promise<void> {
    const socket = this._socket;

    this.cancelReconnect();
    this._isWaitingForAccessPass = authState$.isAccessPassExpired.get();

    if (this._isWaitingForAccessPass) {
      return;
    }

    await cookieService.clearNativeJar();

    // NOTE: Nothing connects if the socket was disconnected or replaced while the jar was being cleared.
    if (socket && this._socket === socket && !socket.connected) {
      // NOTE: Restart, not a bare `connect()`: while a handshake waits for the server, `connect()` sends a second
      // CONNECT packet, which Open WebUI answers with an error that has no message. A handshake in flight also carries
      // the old token; the restart reads the renewed one (`auth`).
      socket.disconnect();
      socket.connect();
    }
  }

  // NOTE: Socket.IO's own backoff: the delay doubles from `reconnectDelay` up to `reconnectDelayMax`, spread by
  // `reconnectRandomization` so that clients do not retry in step.
  private scheduleReconnect(): void {
    if (this._reconnectTimer) return;

    const { reconnectDelay, reconnectDelayMax, reconnectRandomization } = webSocketConfig;
    const delay = Math.min(reconnectDelay * 2 ** this._reconnectAttempts, reconnectDelayMax);
    const spread = delay * reconnectRandomization * (Math.random() * 2 - 1);

    this._reconnectAttempts += 1;
    this._reconnectTimer = setTimeout(() => void this.connect(), Math.round(delay + spread));
  }

  private cancelReconnect(): void {
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
  }

  private getHeaders(): Record<string, string> {
    const apiUrl = getApiUrl();

    // NOTE: Workaround required for the socket to connect to the backend, which rejects WS connections without this header.
    return { Origin: apiUrl, ...getRequestHeaders(apiUrl) };
  }

  // NOTE: One report per run of failed connects, since the socket retries on its own. Only the status and flags are
  // sent: the headers, the Access pass and the server address stay out (ADR 0003).
  private reportConnectError(error: SocketConnectError): void {
    if (this._isConnectErrorReported) {
      return;
    }

    this._isConnectErrorReported = true;
    const { description } = error;
    const status = typeof description === 'number' ? description : undefined;

    Sentry.withScope((scope) => {
      scope.setTag('error.category', 'socket');
      scope.setTag('socket.transport', this._socket?.io.engine?.transport?.name ?? 'unknown');
      scope.setTag('http.status_code', String(status ?? 'unknown'));
      scope.setContext('socket', {
        ...getFailedResponseDetails(error.context),
        hasAccessPass: !!authState$.accessPass.get(),
        hasCustomHeaders: authState$.customHeaders.get().headers.length > 0,
      });
      scope.setFingerprint(['socket-connect-error', error.message, String(status ?? 'unknown')]);
      Sentry.captureException(error);
    });
  }

  // NOTE: Only REST tells why the server refused: an expired Access pass or Open WebUI session goes through the
  // api-client's 401 handling. One request per run of failed connects, since the socket retries on its own.
  private checkSessionOnce(): void {
    if (this._isSessionChecked) {
      return;
    }

    this._isSessionChecked = true;
    // NOTE: The result is not needed: the api-client interceptors act on the response.
    void checkSession(getApiService());
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this._heartbeatTimer = setInterval(() => {
      this._socket?.emit(WebSocketEventName.HEARTBEAT, {});
    }, webSocketConfig.heartbeatInterval);
  }

  private stopHeartbeat(): void {
    if (this._heartbeatTimer) {
      clearInterval(this._heartbeatTimer);
      this._heartbeatTimer = null;
    }
  }
}

export const socketService = new SocketService();
