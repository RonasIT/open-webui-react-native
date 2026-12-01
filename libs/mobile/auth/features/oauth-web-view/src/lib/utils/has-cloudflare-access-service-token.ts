import type { CustomHeader } from '@open-webui-react-native/shared/data-access/auth';

const CF_ACCESS_CLIENT_ID = 'CF-Access-Client-Id';
const CF_ACCESS_CLIENT_SECRET = 'CF-Access-Client-Secret';

export const hasCloudflareAccessServiceToken = (headers: Array<CustomHeader>): boolean => {
  const names = new Set(headers.map(({ name }) => name));

  return names.has(CF_ACCESS_CLIENT_ID) && names.has(CF_ACCESS_CLIENT_SECRET);
};
