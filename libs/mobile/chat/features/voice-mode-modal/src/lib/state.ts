import { observable } from '@legendapp/state';

// NOTE: Read outside the modal too: while voice mode is open, the chat screen leaves an MCP question to the sheet
// drawn inside the modal, so one question never has two live forms.
export const voiceModeState$ = observable({ isVisible: false });
