import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ToolApprovalMode } from '@open-webui-react-native/shared/data-access/api';

export type UseToolApprovalModeLabelsResult = Record<ToolApprovalMode, { title: string; description: string }>;

export function useToolApprovalModeLabels(): UseToolApprovalModeLabelsResult {
  const translate = useTranslation('CHAT.FORM_CHAT_INPUT.TOOL_PERMISSIONS_SHEET');

  return {
    [ToolApprovalMode.FULL]: { title: translate('TEXT_FULL'), description: translate('TEXT_FULL_DESCRIPTION') },
    [ToolApprovalMode.ASK]: { title: translate('TEXT_ASK'), description: translate('TEXT_ASK_DESCRIPTION') },
    [ToolApprovalMode.AUTO]: { title: translate('TEXT_AUTO'), description: translate('TEXT_AUTO_DESCRIPTION') },
  };
}
