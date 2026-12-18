import { BaseEntity } from '@ronas-it/rtkq-entity-api';
import { Expose } from 'class-transformer';

export class ShareChatResponse extends BaseEntity<string> {
  @Expose({ name: 'share_id' })
  public shareId: string | null;
}
