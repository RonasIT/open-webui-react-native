import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useSelector } from '@legendapp/state/react';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { useQueryClient } from '@tanstack/react-query';
import { Fragment, ReactElement, useEffect, useRef, useState } from 'react';
import { CloudflareAccessWebView } from '@open-webui-react-native/mobile/auth/features/cloudflare-access-web-view';
import { ProxyCredentialsSheet } from '@open-webui-react-native/mobile/auth/ui/proxy-credentials-sheet';
import { useLogout } from '@open-webui-react-native/mobile/shared/features/use-logout';
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';
import { cookieService } from '@open-webui-react-native/shared/data-access/cookie';
import { getApiUrl } from '@open-webui-react-native/shared/utils/config';
import { getAccessPassEmail } from './utils/get-access-pass-email';

export function AccessPassExpiredSheet(): ReactElement {
  const translate = useTranslation('AUTH.ACCESS_PASS_EXPIRED_SHEET');
  const queryClient = useQueryClient();
  const { logout } = useLogout();

  const isAccessPassExpired = useSelector(authState$.isAccessPassExpired);
  const sheetRef = useRef<BottomSheetModal>(null);
  const isPresented = useRef(false);
  const [isAccessWebViewVisible, setIsAccessWebViewVisible] = useState(false);

  const serverUrl = getApiUrl();

  const handleSignOutPress = (): void => {
    setIsAccessWebViewVisible(false);
    logout({ shouldClearProxyCredentials: true });
  };

  // NOTE: A stale WebKit session can open the Open WebUI page without a new `CF_Authorization`, so the renewal WebView
  // would close before Cloudflare Access runs.
  const handleSignInPress = async (): Promise<void> => {
    await cookieService.clearWebViewSession();
    setIsAccessWebViewVisible(true);
  };

  // NOTE: A pass issued to another person must not continue this person's Open WebUI session. It is saved first,
  // so the sign-out request passes Access and ends the session on the server too.
  const handleAccessPass = (value: string): void => {
    const previousEmail = getAccessPassEmail(authState$.accessPass.value.get() ?? '');
    const isAnotherPerson = !!previousEmail && previousEmail !== getAccessPassEmail(value);

    setIsAccessWebViewVisible(false);
    authState$.setAccessPass({ serverUrl, value });

    if (isAnotherPerson) {
      handleSignOutPress();

      return;
    }

    authState$.isAccessPassExpired.set(false);
    queryClient.invalidateQueries();
  };

  // NOTE: The sheet follows the flag the api-client raises: concurrent 401s raise it once, any sign-out lowers it.
  // NOTE: Dismissing a modal that was never presented makes it skip the next present, so only a shown sheet is dismissed.
  useEffect(() => {
    if (isAccessPassExpired) {
      sheetRef.current?.present();
      isPresented.current = true;
    } else if (isPresented.current) {
      sheetRef.current?.dismiss();
      isPresented.current = false;
    }
  }, [isAccessPassExpired]);

  return (
    <Fragment>
      <ProxyCredentialsSheet
        sheetRef={sheetRef}
        title={translate('TEXT_TITLE')}
        description={translate('TEXT_DESCRIPTION')}
        primaryButtonText={translate('BUTTON_SIGN_IN')}
        onPrimaryPress={handleSignInPress}
        signOutButtonText={translate('BUTTON_SIGN_OUT')}
        onSignOutPress={handleSignOutPress}
      />
      <CloudflareAccessWebView
        isVisible={isAccessWebViewVisible}
        serverUrl={serverUrl}
        onClose={() => setIsAccessWebViewVisible(false)}
        onAccessPass={handleAccessPass}
      />
    </Fragment>
  );
}
