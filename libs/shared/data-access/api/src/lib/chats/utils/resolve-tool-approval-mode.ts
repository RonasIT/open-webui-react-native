import { UserSettings } from '../../users/models';
import { ToolApprovalMode } from '../enums';
import { ChatResponse } from '../models';

export interface GetPickedToolApprovalModeArgs {
  chat?: ChatResponse;
  sessionMode?: ToolApprovalMode;
  userSettings?: UserSettings | null;
}

// NOTE: As on the web, the mode saved with the chat wins, so one kept on Ask stays on Ask here too. A chat without
// one takes the mode last picked in the app, then the default the web keeps in the user's settings.
export function getPickedToolApprovalMode({
  chat,
  sessionMode,
  userSettings,
}: GetPickedToolApprovalModeArgs): string | undefined {
  return chat?.chat?.params?.tool_approval_mode ?? sessionMode ?? userSettings?.ui?.params?.toolApprovalMode;
}

// NOTE: The mode the backend applies, by the same rules as the backend and the web client: with nothing
// picked, Auto where the server offers it and full access elsewhere; Auto picked before an admin turned
// it off, or a mode the app does not know, falls back to asking, never to full access.
export function resolveToolApprovalMode(mode: string | undefined, isAutoEnabled: boolean): ToolApprovalMode {
  if (!mode) {
    return isAutoEnabled ? ToolApprovalMode.AUTO : ToolApprovalMode.FULL;
  }

  if (mode === ToolApprovalMode.FULL || (mode === ToolApprovalMode.AUTO && isAutoEnabled)) {
    return mode;
  }

  return ToolApprovalMode.ASK;
}
