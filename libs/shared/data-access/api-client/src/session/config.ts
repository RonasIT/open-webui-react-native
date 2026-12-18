export const sessionApiConfig = {
  route: 'v1/auths/sessions',
  refreshRoute: 'v1/auths/sessions/refresh',
  // NOTE: Open WebUI lists the session under this name in Settings → Account → Sessions.
  name: 'Open MobileUI',
  renewBeforeExpirySeconds: 60,
};
