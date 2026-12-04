import { Configuration, supportedOauthProviders } from '@open-webui-react-native/shared/data-access/api';

// NOTE: Auth off and trusted-header both sign the person in with empty credentials; the proxy
// injects the email header for the latter. The app never sets Cf-Access-Authenticated-User-Email.
export const usesEmptyCredentialSignIn = (config: Configuration): boolean =>
  config.features?.auth === false || config.features?.authTrustedHeader === true;

export const hasSupportedSignIn = (config: Configuration): boolean =>
  usesEmptyCredentialSignIn(config) ||
  config.features?.enableLoginForm !== false ||
  Boolean(config.features?.enableLdap) ||
  supportedOauthProviders.some((provider) => provider in (config.oauth?.providers ?? {}));
