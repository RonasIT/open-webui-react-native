export const terminalsApiConfig = {
  route: 'v1/terminals',
  machinesRoute: 'v1/machines',
  // NOTE: The route depends on the server version, so a list fetched for another or an unknown version is never read,
  // and the real version arriving fetches the list by its own route.
  getTerminalsQueryKey: (serverVersion: string | undefined): Array<string | undefined> => [
    'terminals',
    'get',
    serverVersion,
  ],
};
