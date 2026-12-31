import { BaseEntity } from '@ronas-it/rtkq-entity-api';
import { Expose } from 'class-transformer';
import { TerminalScope } from '../enums';

export class Terminal extends BaseEntity<string> {
  @Expose()
  public name: string;

  // NOTE: Only a Terminal made from a template has a scope: one per person, per chat or per model.
  @Expose()
  public scope?: TerminalScope | null;

  constructor(data: Partial<Terminal> = {}) {
    super(data);
    Object.assign(this, data);
  }
}
