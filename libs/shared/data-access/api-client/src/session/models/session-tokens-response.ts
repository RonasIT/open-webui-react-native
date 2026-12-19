import { Expose } from 'class-transformer';

// NOTE: Open WebUI 0.13.1+ answers `POST v1/auths/sessions` and `POST v1/auths/sessions/refresh` with this shape.
export class SessionTokensResponse {
  @Expose()
  public token: string;

  @Expose({ name: 'refresh_token' })
  public refreshToken: string;

  constructor(model: Partial<SessionTokensResponse>) {
    Object.assign(this, model);
  }
}
