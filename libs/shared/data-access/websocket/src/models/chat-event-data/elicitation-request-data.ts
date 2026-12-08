import { Expose } from 'class-transformer';
import { ElicitationMode } from '../../enums';

export class ElicitationRequestData {
  @Expose()
  public mode?: ElicitationMode | null;

  @Expose()
  public message: string;

  // Form mode only: a flat JSON Schema object, camelCase on the wire.
  @Expose()
  public requestedSchema?: Record<string, unknown>;

  // Url mode only.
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
