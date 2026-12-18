import { Expose } from 'class-transformer';
import { UserTtsEngine } from '../enums';

export class TtsSettings {
  @Expose()
  public engine?: UserTtsEngine;

  @Expose()
  public voice?: string;

  // NOTE: The admin's voice when the person chose theirs; another value means the admin changed it since
  @Expose()
  public defaultVoice?: string;

  constructor(response: Partial<TtsSettings>) {
    Object.assign(this, response);
  }
}
