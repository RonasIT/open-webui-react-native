import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import type { CustomHeader, CustomHeadersState } from '../state';

export const emptyCustomHeaders: CustomHeadersState = { serverUrl: null, headers: [] };

const isCustomHeader = (header: unknown): header is CustomHeader =>
  typeof (header as CustomHeader)?.name === 'string' && typeof (header as CustomHeader)?.value === 'string';

export const readSavedCustomHeaders = (): CustomHeadersState => {
  try {
    const { serverUrl, headers } = JSON.parse(appStorageService.customHeaders.get() ?? 'null') ?? {};

    return Array.isArray(headers) && headers.every(isCustomHeader)
      ? { serverUrl: typeof serverUrl === 'string' ? serverUrl : null, headers }
      : emptyCustomHeaders;
  } catch {
    return emptyCustomHeaders;
  }
};
