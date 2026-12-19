export interface PendingSsoSignIn {
  sessionId: string;
  state: string;
  codeVerifier: string;
}

export interface ExchangeSsoSignInCodeParams {
  pendingSignIn: PendingSsoSignIn;
  redirectUrl: string;
}
