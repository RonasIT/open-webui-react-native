import { Configuration, supportedOauthProviders } from '@open-webui-react-native/shared/data-access/api';

// NOTE: Auth off and trusted-header both sign the person in with empty credentials, so each counts
// as a supported way in even when the login form and OAuth are off.
export const hasSupportedSignIn = (config: Configuration): boolean =>
  config.features?.auth === false ||
  config.features?.authTrustedHeader === true ||
  config.features?.enableLoginForm !== false ||
  supportedOauthProviders.some((provider) => provider in (config.oauth?.providers ?? {}));
