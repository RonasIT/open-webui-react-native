import { Expose } from 'class-transformer';

export class StartSignInResponse {
  @Expose({ name: 'session_id' })
  public sessionId: string;

  constructor(model: Partial<StartSignInResponse>) {
    Object.assign(this, model);
  }
}
