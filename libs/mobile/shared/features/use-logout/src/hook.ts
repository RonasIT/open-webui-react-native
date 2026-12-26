import { useQueryClient } from '@tanstack/react-query';
import { clearSharedPayloads } from 'expo-sharing';
import { pendingSharedImagesState$ } from '@open-webui-react-native/mobile/shared/features/use-attached-files';
import { authService, resetChatSessionState } from '@open-webui-react-native/shared/data-access/api';
import { sessionService } from '@open-webui-react-native/shared/data-access/api-client';
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';
import { cookieService } from '@open-webui-react-native/shared/data-access/cookie';
import { localDbService } from '@open-webui-react-native/shared/data-access/local-db';
import { queryPersister } from '@open-webui-react-native/shared/data-access/persist-query-storage';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';

interface LogoutOptions {
  // NOTE: Only a sign-out the person chooses drops the proxy credentials (the Access pass and the custom headers);
  // an expired session keeps them.
  shouldClearProxyCredentials?: boolean;
}

export const useLogout = (): { logout: (options?: LogoutOptions) => Promise<void> } => {
  const queryClient = useQueryClient();

  const logout = async ({ shouldClearProxyCredentials }: LogoutOptions = {}): Promise<void> => {
    const token = appStorageService.token.get();

    // Not awaited: an unreachable server would block the logout until the system request timeout.
    // The result is irrelevant — the session may already be gone and the client state is wiped anyway.
    if (token) {
      authService.signOut().catch(() => undefined);
    }

    sessionService.clear();
    authState$.logout();

    if (shouldClearProxyCredentials) {
      authState$.clearAccessPass();
      authState$.clearCustomHeaders();
    }

    // NOTE: Photos shared into this account must not attach under the next person on this device.
    pendingSharedImagesState$.set([]);
    clearSharedPayloads();
    queryClient.removeQueries();
    resetChatSessionState();
    cookieService.clearAll();
    await queryPersister.removeClient();
    await localDbService.clear();
  };

  return { logout };
};
