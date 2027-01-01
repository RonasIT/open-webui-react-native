import { isSameServer, isTestApiUrl } from '@open-webui-react-native/shared/utils/config';

// NOTE: Saved headers bring their server's address back after a restart before the first check. The test-server alias
// wins over the canonical address, so the sign-in screen picks the test flow by how the address was entered.
export const getInitialApiUrl = (storedApiUrl: string, savedHeadersServerUrl: string | null): string => {
  if (!savedHeadersServerUrl) {
    return storedApiUrl;
  }

  return isTestApiUrl(savedHeadersServerUrl) || !isSameServer(storedApiUrl, savedHeadersServerUrl)
    ? savedHeadersServerUrl
    : storedApiUrl;
};
