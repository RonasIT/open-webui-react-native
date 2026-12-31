import { Expose, Type } from 'class-transformer';
import { TerminalFileRoot } from './file-root';

export class CwdResponse {
  @Expose()
  public cwd?: string;

  @Expose()
  public home?: string;

  // NOTE: The folder Open WebUI's file navigator does not go above (`clampToFileRoot` in FileNav.svelte).
  @Expose()
  @Type(() => TerminalFileRoot)
  public root?: TerminalFileRoot;
}
