import { Expose } from 'class-transformer';

export class AIModelTts {
  @Expose()
  public voice?: string;
}
