import { ShellControlMessage } from '../types';

// NOTE: Text frames are either JSON control messages of the server or plain output; only the output is shown.
export const parseShellControlMessage = (data: string): ShellControlMessage | null => {
  try {
    const message: unknown = JSON.parse(data);

    return typeof message === 'object' && message !== null && 'type' in message
      ? (message as ShellControlMessage)
      : null;
  } catch {
    return null;
  }
};
