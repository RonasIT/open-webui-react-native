export const sessionApiConfig = {
  route: 'v1/auths/sessions',
  refreshRoute: 'v1/auths/sessions/refresh',
  signInRequestRoute: 'v1/auths/sessions/requests',
  exchangeRoute: 'v1/auths/sessions/exchange',
  // NOTE: Open WebUI shows this name on the page where the person approves an SSO sign-in.
  name: 'Open MobileUI',
  // NOTE: Nothing listens here: the sign-in page navigates to this address with the code, and the WebView stops that
  // navigation. Open WebUI accepts only `http://127.0.0.1` with a port for a native app.
  redirectUri: 'http://127.0.0.1:53682/callback',
  renewBeforeExpirySeconds: 60,
};
