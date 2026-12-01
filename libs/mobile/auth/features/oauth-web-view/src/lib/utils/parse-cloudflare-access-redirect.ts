const CLOUDFLARE_ACCESS_LOGIN_HOST = 'cloudflareaccess.com';

export const isCloudflareAccessLoginUrl = (url: string): boolean => {
  try {
    return new URL(url).hostname.endsWith(CLOUDFLARE_ACCESS_LOGIN_HOST);
  } catch {
    return false;
  }
};

// NOTE: After GitHub's POST the WebView lands on Access's login page with the callback URL in redirect_url.
export const readRedirectUrlFromAccessLoginPage = (url: string): string | null => {
  try {
    const redirectUrl = new URL(url).searchParams.get('redirect_url');

    return redirectUrl?.length ? redirectUrl : null;
  } catch {
    return null;
  }
};
