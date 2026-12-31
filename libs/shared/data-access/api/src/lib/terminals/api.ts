import { useQuery, UseQueryOptions, UseQueryResult } from '@tanstack/react-query';
import { AxiosError, HttpStatusCode, isAxiosError } from 'axios';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ApiErrorData } from '@open-webui-react-native/shared/data-access/api-client';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { useGetAppConfiguration } from '../app-configuration/api';
import { terminalsApiConfig } from './config';
import { ShellSocketMessageType } from './enums';
import { Terminal } from './models';
import { terminalsService } from './service';
import { ShellControlMessage, ShellSize } from './types';
import { parseShellControlMessage } from './utils';

interface UseShellProps {
  terminalId: string;
  chatId?: string;
  // NOTE: Unknown until the terminal has measured itself; the Shell starts only then, with its real size.
  size?: ShellSize;
  onOutput: (output: ArrayBuffer | string) => void;
  onExit: () => void;
  onFail: () => void;
}

interface UseShellResult {
  // NOTE: Stays true while the Shell reconnects.
  isStarted: boolean;
  isConnected: boolean;
  sendInput: (input: ArrayBuffer) => void;
}

function useGetTerminals(
  props?: Partial<UseQueryOptions<Array<Terminal>, AxiosError<ApiErrorData>>>,
): UseQueryResult<Array<Terminal>, AxiosError<ApiErrorData>> {
  const { data: config } = useGetAppConfiguration();

  return useQuery<Array<Terminal>, AxiosError<ApiErrorData>>({
    queryFn: terminalsService.getTerminals,
    queryKey: terminalsApiConfig.getTerminalsQueryKey(config?.version),
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: false,
    ...props,
  });
}

function useShell({ terminalId, chatId, size, onOutput, onExit, onFail }: UseShellProps): UseShellResult {
  const [isStarted, setIsStarted] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<WebSocket | null>(null);
  const pendingInputRef = useRef<Array<ArrayBuffer>>([]);
  const hasSize = !!size;
  const cols = size?.cols;
  const rows = size?.rows;

  const flushInput = (): void => {
    const input = pendingInputRef.current;

    if (input.length && socketRef.current?.readyState === WebSocket.OPEN) {
      // NOTE: One frame for everything typed: the Terminal closes the socket when over 64 input frames are waiting.
      socketRef.current.send(new Uint8Array(input.flatMap((chunk) => [...new Uint8Array(chunk)])).buffer);
      pendingInputRef.current = [];
    }
  };

  const sendInput = (input: ArrayBuffer): void => {
    pendingInputRef.current.push(input);
    flushInput();
  };

  const handleOutput = useEffectEvent(onOutput);
  const handleExit = useEffectEvent(onExit);
  const handleFail = useEffectEvent(onFail);

  useEffect(() => {
    if (!hasSize) {
      return;
    }

    let socket: WebSocket | null = null;
    let sessionId: string | undefined;
    let pingTimer: ReturnType<typeof setInterval> | undefined;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let cursor = 0;
    let failedChecks = 0;
    let hasOutput = false;
    let hasExited = false;
    let isFinished = false;

    const finish = (onFinish: () => void): void => {
      if (!isFinished) {
        isFinished = true;
        onFinish();
      }
    };

    const fail = (): void => finish(handleFail);

    // NOTE: A Shell left on the Terminal keeps its process running, so it ends together with the screen.
    const deleteSession = async (): Promise<void> => {
      if (!sessionId) {
        return;
      }

      try {
        await terminalsService.deleteShellSession(terminalId, sessionId, chatId);
      } catch {
        // NOTE: Nothing to show: the screen is already gone.
      }
    };

    // NOTE: Checked before the socket is opened: the request renews an expired token, and only its 404 tells an ended
    // session apart (the close code of the socket depends on the Open WebUI version).
    const resumeSession = async (id: string): Promise<void> => {
      try {
        await terminalsService.checkShellSession(terminalId, id, chatId);
      } catch (error) {
        const response = isAxiosError(error) ? error.response : undefined;

        if (isFinished) {
          return;
        }

        const isNotFound = response?.status === HttpStatusCode.NotFound;
        // NOTE: Open WebUI and the Terminal answer with JSON. A 404 or 502 without it comes from a proxy while Open WebUI
        // restarts, and the Shell is alive behind it.
        const isServerAway =
          !response ||
          (typeof response.data !== 'object' && (isNotFound || response.status >= HttpStatusCode.BadGateway));

        if (isNotFound && !isServerAway) {
          finish(hasExited ? handleExit : handleFail);

          return;
        }

        failedChecks = isServerAway ? 0 : failedChecks + 1;

        if (failedChecks >= terminalsApiConfig.shellMaxFailedChecks) {
          fail();

          return;
        }

        // NOTE: A 404 after a failed check may be a restarted Terminal, so it is a lost session, not `exit`.
        hasExited = false;
        retryTimer = setTimeout(resumeSession, terminalsApiConfig.shellRetryDelayMs, id);

        return;
      }

      failedChecks = 0;

      if (!isFinished) {
        // NOTE: A shell that closed its terminal but still runs (`exec sleep 1000 </dev/null >/dev/null 2>&1`) is closed
        // with 1000 at once every time, so it is reopened after a delay.
        retryTimer = setTimeout(connect, hasExited ? terminalsApiConfig.shellRetryDelayMs : 0, id);
      }
    };

    const connect = (id: string): void => {
      const openedSocket = terminalsService.openShellSocket(terminalId, id);
      let isReplayPossible = hasOutput;
      let output: ShellControlMessage | undefined;
      socket = openedSocket;

      const attach = (): void => {
        if (socketRef.current !== openedSocket) {
          socketRef.current = openedSocket;
          setIsStarted(true);
          setIsConnected(true);
        }
      };

      openedSocket.onopen = () => {
        openedSocket.send(
          JSON.stringify({
            type: ShellSocketMessageType.AUTH,
            token: appStorageService.token.get() ?? '',
            chat_id: chatId ?? '',
            resume: true,
            // NOTE: One byte is asked for again, so an accepted socket always answers. A refused one (4009 of Open Terminal
            // 0.16.2–0.17.22 until it notices the drop) never does, and no input is sent to it.
            cursor: Math.max(cursor - 1, 0),
          }),
        );

        if (!hasOutput) {
          attach();
        }

        pingTimer = setInterval(() => {
          if (openedSocket.readyState === WebSocket.OPEN) {
            openedSocket.send(JSON.stringify({ type: ShellSocketMessageType.PING }));
          }
        }, terminalsApiConfig.shellPingIntervalMs);
      };

      openedSocket.onmessage = ({ data }) => {
        const message = typeof data === 'string' ? parseShellControlMessage(data) : null;
        attach();

        if (message) {
          output = message.end ? message : output;

          return;
        }

        // NOTE: Open WebUI 0.12.0–0.13.0 drops `cursor`, so after a reconnect the Terminal repeats the whole output, with
        // no `output` message before it; remove with 0.13.0 support.
        if (isReplayPossible && !output) {
          handleOutput(terminalsApiConfig.shellResetSequence);
        }

        handleOutput(output?.start === undefined ? data : data.slice(Math.max(cursor - output.start, 0)));
        cursor = output?.end ?? cursor;
        output = undefined;
        isReplayPossible = false;
        hasOutput = true;
      };

      openedSocket.onclose = ({ code }) => {
        const wasAttached = socketRef.current === openedSocket;
        clearInterval(pingTimer);
        socketRef.current = null;
        setIsConnected(false);

        if (hasOutput) {
          hasExited = code === terminalsApiConfig.shellExitCloseCode;
          retryTimer = setTimeout(resumeSession, wasAttached ? 0 : terminalsApiConfig.shellRetryDelayMs, id);
        } else {
          fail();
        }
      };
    };

    const openShell = async (): Promise<void> => {
      try {
        const session = await terminalsService.createShellSession(terminalId, chatId);
        sessionId = session.id;
      } catch {
        fail();

        return;
      }

      if (isFinished) {
        deleteSession();

        return;
      }

      connect(sessionId);
    };

    openShell();

    return () => {
      isFinished = true;
      clearInterval(pingTimer);
      clearTimeout(retryTimer);
      socketRef.current = null;
      pendingInputRef.current = [];
      setIsStarted(false);
      setIsConnected(false);

      if (socket) {
        socket.onopen = null;
        socket.onclose = null;
        socket.onmessage = null;
        socket.close();
      }

      deleteSession();
    };
  }, [hasSize, terminalId, chatId]);

  useEffect(() => {
    if (isConnected && cols && rows) {
      socketRef.current?.send(JSON.stringify({ type: ShellSocketMessageType.RESIZE, cols, rows }));
      flushInput();
    }
  }, [isConnected, cols, rows]);

  return { isStarted, isConnected, sendInput };
}

export const terminalsApi = {
  useGetTerminals,
  useShell,
};
