import { Expose } from 'class-transformer';
import { ElicitationMode } from '../../enums';

export class ElicitationRequestData {
  @Expose()
  public mode?: ElicitationMode | null;

  @Expose()
  public message: string;

  // NOTE: A flat JSON Schema object, camelCase on the wire unlike the fields around it.
  @Expose()
  public requestedSchema?: Record<string, unknown>;

  @Expose()
  public url?: string;

  @Expose({ name: 'server_name' })
  public serverName: string;

  @Expose({ name: 'interaction_id' })
  public interactionId: string;

  constructor(data: Partial<ElicitationRequestData>) {
    Object.assign(this, data);
  }
}
