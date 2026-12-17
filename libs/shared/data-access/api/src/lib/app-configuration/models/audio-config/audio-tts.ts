import { Expose } from 'class-transformer';
import { TtsSplitOn } from '../../enums';

export class AudioTTS {
  @Expose()
  public engine: string;

  @Expose()
  public voice: string;

  @Expose({ name: 'split_on' })
  public splitOn: TtsSplitOn;

  constructor(partial: Partial<AudioTTS>) {
    Object.assign(this, partial);
  }
}
