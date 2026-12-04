export const buildOauthServerUrl = (apiUrl: string, redirectUrl: string): string => {
  if (redirectUrl.startsWith('http://') || redirectUrl.startsWith('https://')) {
    return redirectUrl;
  }

  const path = redirectUrl.startsWith('/') ? redirectUrl : `/${redirectUrl}`;

  return `${apiUrl.replace(/\/$/, '')}${path}`;
};
