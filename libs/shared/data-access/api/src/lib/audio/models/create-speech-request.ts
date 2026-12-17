import { Expose } from 'class-transformer';

export class CreateSpeechRequest {
  @Expose()
  public input: string;

  @Expose()
  public voice: string;

  constructor(request: Partial<CreateSpeechRequest>) {
    Object.assign(this, request);
  }
}
