import { plainToInstance } from 'class-transformer';
import { getApiService, getRequestHeaders } from '@open-webui-react-native/shared/data-access/api-client';
import { getApiUrl } from '@open-webui-react-native/shared/utils/config';
import { isServerVersionAtLeast } from '../app-configuration/utils/is-server-version-at-least';
import { terminalsApiConfig } from './config';
import { ShellSession, Terminal } from './models';

// NOTE: The DOM typings of WebSocket lack React Native's third argument, which carries the request headers.
type NativeWebSocketConstructor = new (
  url: string,
  protocols: string | Array<string> | null,
  options: { headers: Record<string, string> },
) => WebSocket;

class TerminalsService {
  public async getTerminals(): Promise<Array<Terminal>> {
    // NOTE: Open WebUI 0.12.0–0.13.4 lists Terminals at /v1/terminals/, 0.13.5+ at /v1/machines/ with the same rows
    // and answers the old path with its web page (200), which is read as no Terminals; remove with 0.13.4 support.
    const route = isServerVersionAtLeast('0.13.5') ? terminalsApiConfig.machinesRoute : terminalsApiConfig.route;
    // NOTE: No toast: a failed list only hides the Terminal button.
    const response = await getApiService().get<unknown>(`${route}/`, { skipToast: true });

    if (!Array.isArray(response)) {
      return [];
    }

    return plainToInstance(Terminal, response, { excludeExtraneousValues: true });
  }

  public async createShellSession(terminalId: string, chatId?: string): Promise<ShellSession> {
    // NOTE: No toast: the Shell shows its own error with a retry.
    const response = await getApiService().post<object>(this.getShellSessionsRoute(terminalId), undefined, {
      params: { skipToast: true },
      headers: this.getShellSessionHeaders(chatId),
    });

    return plainToInstance(ShellSession, response, { excludeExtraneousValues: true });
  }

  // NOTE: Resolves while the Shell is alive. No Sentry event: 404 is the answer for one that has ended.
  public async checkShellSession(terminalId: string, sessionId: string, chatId?: string): Promise<void> {
    await getApiService().get(
      this.getShellSessionRoute(terminalId, sessionId),
      { skipToast: true, skipSentryReport: true },
      { headers: this.getShellSessionHeaders(chatId), timeout: terminalsApiConfig.shellCheckTimeoutMs },
    );
  }

  // NOTE: No Sentry event: a Shell ended by `exit` is already gone, and the server answers 404.
  public async deleteShellSession(terminalId: string, sessionId: string, chatId?: string): Promise<void> {
    await getApiService().delete(
      this.getShellSessionRoute(terminalId, sessionId),
      { skipToast: true, skipSentryReport: true },
      { headers: this.getShellSessionHeaders(chatId) },
    );
  }

  public openShellSocket(terminalId: string, sessionId: string): WebSocket {
    const apiUrl = getApiUrl();
    const path = this.getShellSessionRoute(terminalId, sessionId);
    const NativeWebSocket = WebSocket as unknown as NativeWebSocketConstructor;
    // NOTE: Headers are matched to the server by its https origin, so they are read for the API URL, not the ws:// one.
    const headers = getRequestHeaders(apiUrl) ?? {};
    const socket = new NativeWebSocket(`${apiUrl.replace(/^http/, 'ws')}/api/${path}`, null, { headers });
    socket.binaryType = 'arraybuffer';

    return socket;
  }

  // NOTE: Same version split as getTerminals: the proxy moved from /v1/terminals/{id}/ to /v1/machines/{id}/ in 0.13.5.
  private getShellSessionsRoute(terminalId: string): string {
    const route = isServerVersionAtLeast('0.13.5') ? terminalsApiConfig.machinesRoute : terminalsApiConfig.route;

    return `${route}/${encodeURIComponent(terminalId)}/${terminalsApiConfig.shellSessionsPath}`;
  }

  private getShellSessionRoute(terminalId: string, sessionId: string): string {
    return `${this.getShellSessionsRoute(terminalId)}/${encodeURIComponent(sessionId)}`;
  }

  // NOTE: The proxy takes the chat from this header, the socket from chat_id of its auth message: both must name
  // the same chat, and a chat-scoped Terminal answers 409 without it.
  private getShellSessionHeaders(chatId?: string): Record<string, string> | undefined {
    return chatId ? { 'X-Session-Id': chatId } : undefined;
  }
}

export const terminalsService = new TerminalsService();
