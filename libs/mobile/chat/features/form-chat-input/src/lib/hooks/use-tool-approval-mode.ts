import { useSelector } from '@legendapp/state/react';
import {
  chatApi,
  ChatResponse,
  getPickedToolApprovalMode,
  isTemporaryChatId,
  resolveToolApprovalMode,
  ToolApprovalMode,
  toolApprovalState$,
  usersApi,
} from '@open-webui-react-native/shared/data-access/api';
import { withOfflineGuard } from '@open-webui-react-native/shared/features/network';

export interface UseToolApprovalModeArgs {
  chat?: ChatResponse;
  isAutoEnabled: boolean;
}

export interface UseToolApprovalModeResult {
  mode: ToolApprovalMode;
  isChanged: boolean;
  selectMode: (mode: ToolApprovalMode) => void;
}

export function useToolApprovalMode({ chat, isAutoEnabled }: UseToolApprovalModeArgs): UseToolApprovalModeResult {
  const { data: userSettings } = usersApi.useGetUserSettings();
  const { mutate: updateChatParams } = chatApi.useUpdateParams();
  const sessionMode = useSelector(toolApprovalState$.mode);

  const mode = resolveToolApprovalMode(getPickedToolApprovalMode({ chat, sessionMode, userSettings }), isAutoEnabled);

  // NOTE: As on the web, a picked mode is saved with the opened chat and becomes the default for chats without one.
  const applyMode = (nextMode: ToolApprovalMode): void => {
    toolApprovalState$.mode.set(nextMode);

    if (chat) {
      updateChatParams({ chatId: chat.id, params: { tool_approval_mode: nextMode } });
    }
  };

  const isSavedOnServer = !!chat && !isTemporaryChatId(chat.id);

  return {
    mode,
    isChanged: mode !== resolveToolApprovalMode(undefined, isAutoEnabled),
    selectMode: isSavedOnServer ? withOfflineGuard(applyMode) : applyMode,
  };
}
