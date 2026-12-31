// NOTE: The chat id becomes the Terminal's session id; a chat that is not saved yet has none.
export interface TerminalSession {
  terminalId: string;
  chatId?: string;
}
