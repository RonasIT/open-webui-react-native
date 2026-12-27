import { TerminalSession } from '../types';
import { getTerminalsRoute } from './get-terminals-route';

// NOTE: Open WebUI turns the chat id in this path into X-Session-Id, so a file loaded by URL without the app's
// headers (an image, a shared file) reaches the same session as the list.
export const getTerminalFilesRoute = ({ terminalId, chatId }: TerminalSession): string => {
  const terminalRoute = `${getTerminalsRoute()}/${encodeURIComponent(terminalId)}`;

  return chatId ? `${terminalRoute}/chats/${encodeURIComponent(chatId)}/files` : `${terminalRoute}/files`;
};
