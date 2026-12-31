import { FolderTerminal } from '../../folders/utils/get-folder-terminal';
import { Terminal } from '../../terminals/models';
import { ChatResponse } from '../models';
import { isTerminalSavedWithChat } from './is-terminal-saved-with-chat';

export interface ResolveChatTerminalIdArgs {
  chat?: ChatResponse;
  // NOTE: The value of `chatTerminalState$` for the chat; an empty string means the Terminal was removed.
  pickedTerminalId?: string;
  folderTerminal?: FolderTerminal;
  terminals: Array<Terminal>;
}

// NOTE: As on the server, a chat moved to a folder with another Terminal keeps its own, while the person can use it.
export function resolveChatTerminalId({
  chat,
  pickedTerminalId,
  folderTerminal,
  terminals,
}: ResolveChatTerminalIdArgs): string | undefined {
  const savedTerminalId = isTerminalSavedWithChat(chat?.id) ? chat?.chat.terminalId : undefined;
  const ownTerminalId = (pickedTerminalId ?? savedTerminalId) || undefined;
  const isOwnTerminalAvailable = terminals.some(({ id }) => id === ownTerminalId);
  // NOTE: The server answers 409 to a Terminal from a template while the chat has another one saved, so a chat whose own
  // Terminal is gone sends none.
  const isFolderTerminalRefused = Boolean(savedTerminalId && folderTerminal?.id.startsWith('template:'));

  return folderTerminal?.isFixed && !isOwnTerminalAvailable && !isFolderTerminalRefused
    ? folderTerminal.id
    : ownTerminalId;
}
