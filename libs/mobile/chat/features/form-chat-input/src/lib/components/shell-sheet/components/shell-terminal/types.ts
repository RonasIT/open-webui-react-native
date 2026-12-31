import { ShellPageMessageType } from './enums';

export interface ShellTheme {
  background: string;
  foreground: string;
  cursor: string;
  cursorAccent: string;
  selectionBackground: string;
}

// NOTE: Sent by host.js: `ready` and `resize` carry the size of the terminal, `input` the typed bytes in base64.
export type ShellPageMessage =
  | { type: ShellPageMessageType.READY | ShellPageMessageType.RESIZE; cols: number; rows: number }
  | { type: ShellPageMessageType.INPUT; data: string };
