import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import type { CustomHeader, CustomHeadersState } from '../state';

const isCustomHeader = (header: unknown): header is CustomHeader =>
  typeof (header as CustomHeader)?.name === 'string' && typeof (header as CustomHeader)?.value === 'string';

const isSavedCustomHeaders = (value: unknown): value is CustomHeadersState => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const { serverUrl, headers } = value as Partial<CustomHeadersState>;

  return (
    typeof serverUrl === 'string' && serverUrl.length > 0 && Array.isArray(headers) && headers.every(isCustomHeader)
  );
};

export const readSavedCustomHeaders = (): CustomHeadersState | null => {
  try {
    const parsed: unknown = JSON.parse(appStorageService.customHeaders.get() ?? 'null');

    // NOTE: Storage may hold a record written by an older version without its server address; it belongs to no server.
    return isSavedCustomHeaders(parsed) ? { serverUrl: parsed.serverUrl, headers: parsed.headers } : null;
  } catch {
    return null;
  }
};
