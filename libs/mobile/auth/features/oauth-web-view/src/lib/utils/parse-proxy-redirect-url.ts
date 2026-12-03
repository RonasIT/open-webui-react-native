import { getHost } from '@open-webui-react-native/shared/utils/config';

import { buildOauthServerUrl } from './build-oauth-server-url';

// NOTE: Some header gateways answer a POST redirect (e.g. from an OAuth provider) with a login page that
// keeps the intended Open WebUI URL in redirect_url. Cloudflare Access does this; others may use the same shape.
export const readRedirectUrlQueryParam = (url: string): string | null => {
  try {
    const redirectUrl = new URL(url).searchParams.get('redirect_url');

    return redirectUrl?.length ? redirectUrl : null;
  } catch {
    return null;
  }
};

export const isOauthServerRedirectTarget = (redirectUrl: string, apiUrl: string): boolean => {
  try {
    return getHost(buildOauthServerUrl(apiUrl, redirectUrl)) === getHost(apiUrl);
  } catch {
    return false;
  }
};
