import { appConfigurationApiConfig } from '../config';
import { isParsedVersionAtLeast, parseVersion } from './parse-version';

// NOTE: Takes the version as a string, so the connect screen can check a server before it is saved.
// A version the app cannot parse is supported: the app cannot prove the server is too old.
export const isServerVersionSupported = (version?: string): boolean => {
  const server = parseVersion(version);
  const minimum = parseVersion(appConfigurationApiConfig.minServerVersion);

  return !server || !minimum || isParsedVersionAtLeast(server, minimum);
};
