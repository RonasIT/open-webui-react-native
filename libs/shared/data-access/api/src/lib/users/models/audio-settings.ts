import { Expose, Type } from 'class-transformer';
import { SttSettings } from './stt-settings';
import { TtsSettings } from './tts-settings';

export class AudioSettings {
  @Expose()
  @Type(() => SttSettings)
  public stt?: SttSettings;

  @Expose()
  @Type(() => TtsSettings)
  public tts?: TtsSettings;

  constructor(response: Partial<AudioSettings>) {
    Object.assign(this, response);
  }
}
