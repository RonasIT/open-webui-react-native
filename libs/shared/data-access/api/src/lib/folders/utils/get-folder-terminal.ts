import { TerminalScope } from '../../terminals/enums';
import { Terminal } from '../../terminals/models';
import { FolderResponse } from '../models/folder-response';
import { isFolderTerminalSupported } from './is-folder-terminal-supported';

export interface FolderTerminal {
  id: string;
  isFixed: boolean;
}

// NOTE: As on the web, a folder only suggests a Terminal made per chat or per model; any other, one missing from the
// person's list included, is the only one the server accepts in its chats.
export function getFolderTerminal(
  folder: FolderResponse | undefined,
  terminals: Array<Terminal>,
): FolderTerminal | undefined {
  const id = folder?.data?.terminalId;

  if (!id || !isFolderTerminalSupported()) {
    return undefined;
  }

  const scope = terminals.find((terminal) => terminal.id === id)?.scope;

  return { id, isFixed: scope !== TerminalScope.CHAT && scope !== TerminalScope.MODEL };
}
