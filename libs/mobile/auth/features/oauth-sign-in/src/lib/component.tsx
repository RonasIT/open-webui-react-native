import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { Fragment, ReactElement, useState } from 'react';
import { OauthWebView } from '@open-webui-react-native/mobile/auth/features/oauth-web-view';
import { useMfaNavigation } from '@open-webui-react-native/mobile/auth/features/use-mfa-navigation';
import { AppButton } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import {
  appConfigurationApi,
  MfaChallenge,
  oauthProvidersConfig,
  SupportedOauthProvider,
} from '@open-webui-react-native/shared/data-access/api';
import { PendingSsoSignIn, sessionService } from '@open-webui-react-native/shared/data-access/api-client';
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';
import { getApiUrl } from '@open-webui-react-native/shared/utils/config';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { oauthProviderIcons } from './config';

interface OauthSignInProps {
  provider: SupportedOauthProvider;
  providerName?: string;
  onSuccess?: () => void;
}

export function OauthSignIn({ provider, providerName, onSuccess }: OauthSignInProps): ReactElement {
  const translate = useTranslation('AUTH.SIGN_IN.OAUTH_SIGN_IN');
  const { name, hasServerName } = oauthProvidersConfig[provider];
  const displayName = (hasServerName && providerName) || name;
  const { openStep } = useMfaNavigation();
  const { data: config } = appConfigurationApi.useGetServerConfiguration(getApiUrl(), { staleTime: Infinity });

  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [pendingSignIn, setPendingSignIn] = useState<PendingSsoSignIn | null>(null);

  // NOTE: Open WebUI 0.12.0–0.13.0 have no sign-in request, and the WebView reads the token from the page there;
  // remove that path with 0.13.0 support.
  const handleSignInPress = async (): Promise<void> => {
    if (!config?.features?.authSessions) {
      setPendingSignIn(null);
      setIsModalVisible(true);

      return;
    }

    try {
      setIsStarting(true);
      setPendingSignIn(await sessionService.startSsoSignIn());
      setIsModalVisible(true);
    } catch {
      ToastService.showError(translate('TEXT_THIS_SIGN_IN_METHOD_IS_UNAVAILABLE'));
    } finally {
      setIsStarting(false);
    }
  };

  const handleCloseModal = (): void => setIsModalVisible(false);

  const handleMfaChallenge = (challenge: MfaChallenge): void => {
    handleCloseModal();
    //NOTE Navigate once the WebView modal is closed.
    setTimeout(() => openStep(challenge), 300);
  };

  const handleToken = async (token: string): Promise<void> => {
    handleCloseModal();

    authState$.signIn(token);
    // NOTE: Lets `Stack.Protected` add the signed-in routes; a reset before that finds no `(main)` and fails.
    await new Promise<void>((resolve) => setTimeout(resolve, 100));
    onSuccess?.();
  };

  return (
    <Fragment>
      <AppButton
        text={translate('BUTTON_CONTINUE_WITH', { provider: displayName })}
        iconName={oauthProviderIcons[provider]?.iconName}
        iconClassName={oauthProviderIcons[provider]?.iconClassName}
        isLoading={isStarting}
        onPress={handleSignInPress}
      />
      <OauthWebView
        isVisible={isModalVisible}
        provider={provider}
        pendingSignIn={pendingSignIn}
        onClose={handleCloseModal}
        onGetToken={handleToken}
        onMfaChallenge={handleMfaChallenge}
      />
    </Fragment>
  );
}
