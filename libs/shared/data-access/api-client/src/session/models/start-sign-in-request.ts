import { Expose } from 'class-transformer';

export class StartSignInRequest {
  @Expose()
  public name: string;

  @Expose({ name: 'redirect_uri' })
  public redirectUri: string;

  @Expose()
  public state: string;

  @Expose({ name: 'code_challenge' })
  public codeChallenge: string;

  constructor(request: Partial<StartSignInRequest>) {
    Object.assign(this, request);
  }
}
