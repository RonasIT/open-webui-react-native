import { BaseEntity } from '@ronas-it/rtkq-entity-api';

export class ShellSession extends BaseEntity<string> {
  constructor(data: Partial<ShellSession> = {}) {
    super(data);
    Object.assign(this, data);
  }
}
