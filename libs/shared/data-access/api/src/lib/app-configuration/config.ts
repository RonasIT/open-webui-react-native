export const appConfigurationApiConfig = {
  route: '/config',
  getConfigQueryKey: ['config'],
  getUrlConfigQueryKey: (url: string): Array<string> => ['url-config', url],
  configStaleTime: 5 * 60 * 1000,
  urlConfigRequestTimeout: 10 * 1000,
  minServerVersion: '0.12.0',
};
