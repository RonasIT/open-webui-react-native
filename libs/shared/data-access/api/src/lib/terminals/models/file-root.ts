import { Expose } from 'class-transformer';

export class TerminalFileRoot {
  @Expose()
  public path?: string;
}
