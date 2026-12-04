import { authState$, CustomHeader } from '../state';

// NOTE: The headers of this server: its bound ones and the ones entered while connecting. A set bound to another server
// is not its own, so it is neither shown nor sent to this one.
export const getServerCustomHeaders = (serverUrl: string): Array<CustomHeader> => {
  const { serverUrl: boundServerUrl, headers } = authState$.customHeaders.get();

  return !boundServerUrl || boundServerUrl === serverUrl ? headers : [];
};
