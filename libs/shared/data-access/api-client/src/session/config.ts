export const sessionConfig = {
  route: 'v1/auths/sessions',
  refreshRoute: 'v1/auths/sessions/refresh',
  // NOTE: Open WebUI lists the session under this name in Settings → Account → Sessions.
  name: 'Open MobileUI',
  // NOTE: Open WebUI before 0.14.2 issues a token for weeks and needs no renewal; 0.14.2+ issues 15 minutes.
  shortLivedTokenSeconds: 24 * 60 * 60,
  renewBeforeExpirySeconds: 60,
};
