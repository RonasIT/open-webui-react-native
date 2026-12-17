import { Expose } from 'class-transformer';

export class AIModelTts {
  // NOTE: The model's own voice for read aloud, set by the admin; wins over the admin's default voice
  @Expose()
  public voice?: string;
}
