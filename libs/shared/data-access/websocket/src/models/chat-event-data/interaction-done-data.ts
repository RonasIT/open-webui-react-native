import { Expose } from 'class-transformer';

export class InteractionDoneData {
  @Expose({ name: 'interaction_id' })
  public interactionId: string;

  constructor(data: Partial<InteractionDoneData>) {
    Object.assign(this, data);
  }
}
