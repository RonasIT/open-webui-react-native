import { Expose } from 'class-transformer';

export class RefreshSessionRequest {
  @Expose({ name: 'refresh_token' })
  public refreshToken: string;

  @Expose({ name: 'request_id' })
  public requestId: string;

  constructor(request: Partial<RefreshSessionRequest>) {
    Object.assign(this, request);
  }
}
