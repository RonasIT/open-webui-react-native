import { BaseEntity } from '@ronas-it/rtkq-entity-api';
import { Expose } from 'class-transformer';

export class TeamInfo extends BaseEntity<string> {
  @Expose()
  public name: string;

  constructor(model: Partial<TeamInfo>) {
    super(model);
    Object.assign(this, model);
  }
}
