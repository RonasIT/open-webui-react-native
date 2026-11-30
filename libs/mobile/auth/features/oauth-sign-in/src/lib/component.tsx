import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { Fragment, ReactElement, useState } from 'react';
import { OauthWebView } from '@open-webui-react-native/mobile/auth/features/oauth-web-view';
import { useMfaNavigation } from '@open-webui-react-native/mobile/auth/features/use-mfa-navigation';
import { AppButton } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import {
  MfaChallenge,
  oauthProvidersConfig,
  SupportedOauthProvider,
} from '@open-webui-react-native/shared/data-access/api';
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';
import { cookieService } from '@open-webui-react-native/shared/data-access/cookie';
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

  const [isModalVisible, setIsModalVisible] = useState(false);

  const handleSignInPress = async (): Promise<void> => setIsModalVisible(true);

  const handleCloseModal = (): void => setIsModalVisible(false);

  const handleMfaChallenge = (challenge: MfaChallenge): void => {
    handleCloseModal();
    //NOTE Navigate once the WebView modal is closed.
    setTimeout(() => openStep(challenge), 300);
  };

  const handleToken = async (token: string, expiresAt?: number | null): Promise<void> => {
    handleCloseModal();

    // NOTE: Sign-in opens the socket, which reads the native jar once, so the WebView's cookies go first.
    if (authState$.accessPass.get()) {
      await cookieService.clearOauthJar();
    }

    authState$.signIn(token, expiresAt);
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
        onPress={handleSignInPress}
      />
      <OauthWebView
        isVisible={isModalVisible}
        provider={provider}
        onClose={handleCloseModal}
        onGetToken={handleToken}
        onMfaChallenge={handleMfaChallenge}
      />
    </Fragment>
  );
}
