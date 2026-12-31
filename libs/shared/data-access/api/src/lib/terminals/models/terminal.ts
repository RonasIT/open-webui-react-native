import { BaseEntity } from '@ronas-it/rtkq-entity-api';
import { Expose } from 'class-transformer';

export class Terminal extends BaseEntity<string> {
  @Expose()
  public name: string;

  constructor(data: Partial<Terminal> = {}) {
    super(data);
    Object.assign(this, data);
  }
}
