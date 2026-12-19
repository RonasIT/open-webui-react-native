import { Expose } from 'class-transformer';

export class CreateSessionRequest {
  @Expose()
  public name: string;

  constructor(request: Partial<CreateSessionRequest>) {
    Object.assign(this, request);
  }
}
