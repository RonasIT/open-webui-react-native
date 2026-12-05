import * as Sentry from '@sentry/react-native';
import { isEqual } from 'lodash-es';
import { io, Socket } from 'socket.io-client';

import { checkSession, getApiService, getRequestHeaders } from '@open-webui-react-native/shared/data-access/api-client';
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';
import { cookieService } from '@open-webui-react-native/shared/data-access/cookie';
import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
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
  private _reconnectTimer: ReturnType<typeof setTimeout> | undefined;

  public init(token: string, onConnect: () => void, onDisconnect: () => void): void {
    if (this._socket) return;

    this._socket = io(getApiUrl(), {
      path: webSocketConfig.path,
      transports: webSocketConfig.transports,
      tryAllTransports: webSocketConfig.tryAllTransports,
      auth: { token },
      extraHeaders: this.getHeaders(),
      autoConnect: false,
      reconnection: false,
    });

    this._socket.on(SocketState.CONNECT, () => {
      if (this._socket?.id) {
        this._socketSessionId = this._socket.id;
        this._isSessionChecked = false;
        this._isConnectErrorReported = false;
        this.startHeartbeat();

        if (authState$.isCustomHeadersRejected.get()) {
          authState$.isCustomHeadersRejected.set(false);
          queryClient.invalidateQueries();
        }

        onConnect();
      }
    });

    this._socket.on(SocketState.DISCONNECT, (reason: string) => {
      this._socketSessionId = '';
      this.stopHeartbeat();
      onDisconnect();

      // NOTE: As Socket.IO does: a close by this app or by the server's own choice is not retried.
      if (reason !== 'io client disconnect' && reason !== 'io server disconnect') {
        this.scheduleReconnect();
      }
    });

    // NOTE: The socket retries on its own, so no toast: a toast every few seconds is noise, and a server that
    // answers REST but drops the live connection (e.g. behind Cloudflare Access) still works.
    this._socket.on(SocketState.CONNECT_ERROR, (error: SocketConnectError) => {
      const proxyCredentialsNeedRenewal =
        authState$.isCustomHeadersRejected.get() || authState$.isAccessPassExpired.get();

      if (!proxyCredentialsNeedRenewal) {
        this.reportConnectError(error);
      }

      this.checkSessionOnce();
      this.scheduleReconnect();
    });

    this._socket.on(SocketState.RECONNECT, () => {
      onConnect();

      for (const [event, listeners] of Object.entries(this._listeners)) {
        listeners.forEach((listener) => {
          this._socket?.on(event, listener.callback);
        });
      }
    });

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

  public disconnect(): void {
    this.stopHeartbeat();
    clearTimeout(this._reconnectTimer);
    this._reconnectTimer = undefined;
    this._socket?.disconnect();
    this._socket = null;
    this._socketSessionId = '';
    this._listeners = {};
    this._isSessionChecked = false;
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

  // NOTE: The native cookie jar is cleared before every connect, the first one, the retries and a new-headers one alike.
  // React Native's WebSocket adds the jar's cookies to the handshake, and one stray cookie hides the Access pass from
  // Cloudflare. The connect waits for the clear.
  private async connect(): Promise<void> {
    const socket = this._socket;

    clearTimeout(this._reconnectTimer);
    this._reconnectTimer = undefined;

    await cookieService.clearNativeJar();

    // NOTE: Nothing connects if the socket was disconnected or replaced while the jar was being cleared.
    if (socket && this._socket === socket && !socket.connected) {
      socket.connect();
    }
  }

  private scheduleReconnect(): void {
    if (this._reconnectTimer) return;

    this._reconnectTimer = setTimeout(() => void this.connect(), webSocketConfig.reconnectDelay);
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
