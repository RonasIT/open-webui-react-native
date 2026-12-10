import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { appConfigurationApiConfig } from '../config';
import { Configuration } from '../models';

const parseVersion = (version?: string): Array<number> | null => {
  const match = version?.match(/^v?(\d+)\.(\d+)\.(\d+)/);

  return match ? match.slice(1).map(Number) : null;
};

const isParsedVersionAtLeast = (version: Array<number>, target: Array<number>): boolean => {
  const index = version.findIndex((part, partIndex) => part !== target[partIndex]);

  return index === -1 || version[index] > target[index];
};

// NOTE: An unknown version is not "at least" anything, so callers fall back to the old-server path.
export const isServerVersionAtLeast = (version: string): boolean => {
  const configuration = queryClient.getQueryData<Configuration>(appConfigurationApiConfig.getConfigQueryKey);
  const server = parseVersion(configuration?.version);
  const target = parseVersion(version);

  return !!server && !!target && isParsedVersionAtLeast(server, target);
};

// NOTE: Takes the version as a string, so the connect screen can check a server before it is saved.
// A version the app cannot parse is supported: the app cannot prove the server is too old.
export const isServerVersionSupported = (version?: string): boolean => {
  const server = parseVersion(version);
  const minimum = parseVersion(appConfigurationApiConfig.minServerVersion);

  return !server || !minimum || isParsedVersionAtLeast(server, minimum);
};
