import { Expose, Transform, Type } from 'class-transformer';
import { AIModelCapabilities } from './model-capabilities';
import { AIModelTts } from './model-tts';

export class AIModelMeta {
  @Expose()
  public hidden?: boolean;

  @Expose()
  public toolIds?: Array<string>;

  // Feature ids in the server's snake_case form, e.g. `image_generation`, `web_search`.
  @Expose()
  public defaultFeatureIds?: Array<string>;

  // NOTE: Open WebUI 0.13.5+ saves the default Terminal as `machineId`, and a model saved earlier keeps `terminalId`;
  // as on the web, a present `machineId` wins even when empty.
  @Expose()
  @Transform(({ obj }) => ('machineId' in obj ? obj.machineId : obj.terminalId) || undefined, { toClassOnly: true })
  public terminalId?: string;

  @Expose()
  @Type(() => AIModelCapabilities)
  public capabilities?: AIModelCapabilities;

  @Expose()
  @Type(() => AIModelTts)
  public tts?: AIModelTts;
}
