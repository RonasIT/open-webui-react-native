export const terminalsApiConfig = {
  route: 'v1/terminals',
  machinesRoute: 'v1/machines',
  shellSessionsPath: 'api/terminals',
  // NOTE: Longer than the 10 seconds Open WebUI itself waits for the Terminal before it answers 502.
  shellCheckTimeoutMs: 15 * 1000,
  shellPingIntervalMs: 25000,
  // NOTE: Not proof of `exit` by itself: Open WebUI 0.12.x closes with 1000 whenever the Terminal drops the socket, so
  // the session is also checked and must be gone.
  shellExitCloseCode: 1000,
  shellRetryDelayMs: 3000,
  // NOTE: Counts the error answers of Open WebUI in a row, not a missing network: 12 seconds of delays plus the answers.
  shellMaxFailedChecks: 5,
  // NOTE: ESC c clears the screen, the scrollback and the modes of xterm; its theme and size are options and stay.
  shellResetSequence: '\x1bc',
  // NOTE: The route depends on the server version, so a list fetched for another or an unknown version is never read,
  // and the real version arriving fetches the list by its own route.
  getTerminalsQueryKey: (serverVersion: string | undefined): Array<string | undefined> => [
    'terminals',
    'get',
    serverVersion,
  ],
};
