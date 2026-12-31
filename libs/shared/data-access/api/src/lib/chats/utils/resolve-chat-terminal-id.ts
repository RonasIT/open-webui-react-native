import { ChatResponse } from '../models';
import { isTerminalSavedWithChat } from './is-terminal-saved-with-chat';

export interface ResolveChatTerminalIdArgs {
  chat?: ChatResponse;
  // NOTE: The value of `chatTerminalState$` for the chat; an empty string means the Terminal was removed.
  pickedTerminalId?: string;
}

export function resolveChatTerminalId({ chat, pickedTerminalId }: ResolveChatTerminalIdArgs): string | undefined {
  const savedTerminalId = isTerminalSavedWithChat(chat?.id) ? chat?.chat.terminalId : undefined;

  return (pickedTerminalId ?? savedTerminalId) || undefined;
}
