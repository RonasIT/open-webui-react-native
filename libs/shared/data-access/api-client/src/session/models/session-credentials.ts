import { Expose } from 'class-transformer';

// NOTE: What Open WebUI 0.14.2+ answers to `POST v1/auths/sessions` and `POST v1/auths/sessions/refresh`.
export class SessionCredentials {
  @Expose()
  public token: string;

  @Expose({ name: 'refresh_token' })
  public refreshToken: string;
}
