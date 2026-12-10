import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useSelector } from '@legendapp/state/react';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ReactElement, useEffect, useRef } from 'react';
import { ProxyCredentialsSheet } from '@open-webui-react-native/mobile/auth/ui/proxy-credentials-sheet';
import { useLogout } from '@open-webui-react-native/mobile/shared/features/use-logout';
import {
  appConfigurationApi,
  appConfigurationApiConfig,
  isServerVersionSupported,
} from '@open-webui-react-native/shared/data-access/api';
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';

// NOTE: The app drops the code paths of older servers, where a save could erase the person's other settings,
// so a signed-in person on such a server cannot go past this sheet.
export function ServerUpdateNeededSheet(): ReactElement {
  const translate = useTranslation('AUTH.SERVER_UPDATE_NEEDED_SHEET');
  const { logout } = useLogout();

  const isAuthenticated = useSelector(authState$.isAuthenticated);
  const { data: configuration } = appConfigurationApi.useGetAppConfiguration({ enabled: isAuthenticated });

  const sheetRef = useRef<BottomSheetModal>(null);
  const isPresented = useRef(false);

  const isServerUpdateNeeded = isAuthenticated && !isServerVersionSupported(configuration?.version);

  // NOTE: Dismissing a modal that was never presented makes it skip the next present, so only a shown sheet is dismissed.
  useEffect(() => {
    if (isServerUpdateNeeded) {
      sheetRef.current?.present();
      isPresented.current = true;
    } else if (isPresented.current) {
      sheetRef.current?.dismiss();
      isPresented.current = false;
    }
  }, [isServerUpdateNeeded]);

  return (
    <ProxyCredentialsSheet
      sheetRef={sheetRef}
      title={translate('TEXT_TITLE')}
      description={translate('TEXT_DESCRIPTION', {
        version: configuration?.version,
        minVersion: appConfigurationApiConfig.minServerVersion,
      })}
      signOutButtonText={translate('BUTTON_SIGN_OUT')}
      onSignOutPress={() => logout({ shouldClearProxyCredentials: true })}
    />
  );
}
