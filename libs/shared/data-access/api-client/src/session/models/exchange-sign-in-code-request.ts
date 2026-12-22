import { Expose } from 'class-transformer';

export class ExchangeSignInCodeRequest {
  @Expose({ name: 'session_id' })
  public sessionId: string;

  @Expose()
  public code: string;

  @Expose({ name: 'code_verifier' })
  public codeVerifier: string;

  @Expose({ name: 'redirect_uri' })
  public redirectUri: string;

  constructor(request: Partial<ExchangeSignInCodeRequest>) {
    Object.assign(this, request);
  }
}
