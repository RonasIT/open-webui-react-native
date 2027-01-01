import { isSameServer } from '@open-webui-react-native/shared/utils/config';
import { authState$, CustomHeader } from '../state';

// NOTE: The empty list is shared so a selector or effect dependency does not change on every read.
const noCustomHeaders: Array<CustomHeader> = [];

export const getServerCustomHeaders = (serverUrl: string): Array<CustomHeader> => {
  const { serverUrl: boundServerUrl, headers } = authState$.customHeaders.get();

  return isSameServer(boundServerUrl, serverUrl) ? headers : noCustomHeaders;
};
