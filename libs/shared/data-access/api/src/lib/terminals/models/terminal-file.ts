import { Exclude, Expose } from 'class-transformer';
import { TerminalFileType } from '../enums';

export class TerminalFile {
  @Expose()
  public name: string;

  @Expose()
  public type: TerminalFileType;

  @Expose()
  public size?: number;

  @Expose()
  public modified?: number;

  @Exclude()
  public get isDirectory(): boolean {
    return this.type === TerminalFileType.DIRECTORY;
  }

  constructor(file: Partial<TerminalFile> = {}) {
    Object.assign(this, file);
  }
}
