import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import type { CustomHeadersState } from '../state';

// NOTE: Only a set bound to a server is stored. The entered ones stay in memory, so headers typed for one address
// are not applied to whatever address the person connects to after the app restarts.
export const storeCustomHeaders = (customHeaders: CustomHeadersState): void => {
  if (customHeaders.serverUrl) {
    appStorageService.customHeaders.set(JSON.stringify(customHeaders));
  } else {
    appStorageService.customHeaders.remove();
  }
};
