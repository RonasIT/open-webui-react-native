import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useSelector } from '@legendapp/state/react';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { useQueryClient } from '@tanstack/react-query';
import { router, usePathname } from 'expo-router';
import { ReactElement, useEffect, useRef } from 'react';
import { ProxyCredentialsSheet } from '@open-webui-react-native/mobile/auth/ui/proxy-credentials-sheet';
import { useLogout } from '@open-webui-react-native/mobile/shared/features/use-logout';
import { navigationConfig } from '@open-webui-react-native/mobile/shared/utils/navigation';
import { authService } from '@open-webui-react-native/shared/data-access/api';
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';
import { getApiUrl } from '@open-webui-react-native/shared/utils/config';

export function CustomHeadersRejectedSheet(): ReactElement {
  const translate = useTranslation('AUTH.CUSTOM_HEADERS_REJECTED_SHEET');
  const queryClient = useQueryClient();
  const { logout } = useLogout();

  const isCustomHeadersRejected = useSelector(authState$.isCustomHeadersRejected);
  const isEditingCustomHeaders = usePathname().includes('custom-headers');

  const sheetRef = useRef<BottomSheetModal>(null);
  const isPresented = useRef(false);

  const handleSignOutPress = (): void => {
    logout({ shouldClearProxyCredentials: true });
  };

  const handleEditHeadersPress = (): void => {
    router.push(`/${navigationConfig.auth.customHeaders({ serverUrl: getApiUrl() })}`);
  };

  const clearRejectedState = (): void => {
    authState$.isCustomHeadersRejected.set(false);
    queryClient.invalidateQueries();
  };

  const tryProfileAndClearIfAccepted = async (): Promise<void> => {
    try {
      await authService.getProfile();
      clearRejectedState();
    } catch {
      // Headers still rejected: the sheet stays up.
    }
  };

  // NOTE: The sheet follows the flag the api-client raises: concurrent 401s raise it once, any sign-out lowers it.
  // NOTE: Edit headers navigates away; the modal must hide so the form is usable and show again when the person comes back.
  useEffect(() => {
    if (!isCustomHeadersRejected) {
      if (isPresented.current) {
        sheetRef.current?.dismiss();
        isPresented.current = false;
      }

      return;
    }

    if (isEditingCustomHeaders) {
      if (isPresented.current) {
        sheetRef.current?.dismiss();
        isPresented.current = false;
      }

      return;
    }

    sheetRef.current?.present();
    isPresented.current = true;
  }, [isCustomHeadersRejected, isEditingCustomHeaders]);

  // NOTE: The admin may fix headers on the server without editing them here; retry until profile answers again.
  useEffect(() => {
    if (!isCustomHeadersRejected || isEditingCustomHeaders) {
      return;
    }

    void tryProfileAndClearIfAccepted();
    const timer = setInterval(() => {
      void tryProfileAndClearIfAccepted();
    }, 10_000);

    return () => clearInterval(timer);
  }, [isCustomHeadersRejected, isEditingCustomHeaders]);

  return (
    <ProxyCredentialsSheet
      sheetRef={sheetRef}
      title={translate('TEXT_TITLE')}
      description={translate('TEXT_DESCRIPTION')}
      primaryButtonText={translate('BUTTON_EDIT_HEADERS')}
      onPrimaryPress={handleEditHeadersPress}
      signOutButtonText={translate('BUTTON_SIGN_OUT')}
      onSignOutPress={handleSignOutPress}
    />
  );
}