import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { appConfigurationApiConfig } from '../config';
import { Configuration } from '../models';
import { isParsedVersionAtLeast, parseVersion } from './parse-version';

// NOTE: An unknown version is not "at least" anything, so callers fall back to the old-server path.
export const isServerVersionAtLeast = (version: string): boolean => {
  const configuration = queryClient.getQueryData<Configuration>(appConfigurationApiConfig.getConfigQueryKey);
  const server = parseVersion(configuration?.version);
  const target = parseVersion(version);

  return !!server && !!target && isParsedVersionAtLeast(server, target);
};
