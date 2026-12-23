import { chatApi } from '@open-webui-react-native/shared/data-access/api';
import { chatSyncService } from '@open-webui-react-native/shared/data-access/chat-sync';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';

export const useUnarchiveAllChats = (): ReturnType<typeof chatApi.useUnarchiveAllChats> =>
  chatApi.useUnarchiveAllChats({
    // NOTE: Bulk restore returns no messages to save for offline use.
    onSuccess: () => {
      void chatSyncService.sync();
    },
    onError: (error) => {
      if (!error.response) {
        ToastService.showError();
      }
    },
  });
