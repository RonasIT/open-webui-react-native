import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { isServerVersionAtLeast } from '@open-webui-react-native/shared/data-access/api';

export interface UseTerminalLabelsResult {
  defaultName: string;
  sheetTitle: string;
  searchPlaceholder: string;
  sharedSectionTitle: string;
  currentLabel: string;
  changeLabel: string;
}

export function useTerminalLabels(): UseTerminalLabelsResult {
  const translate = useTranslation('CHAT.FORM_CHAT_INPUT');

  // NOTE: Open WebUI 0.13.5+ calls a Terminal "Machine" on the web, and the app shows the web's words;
  // remove with 0.13.4 support.
  if (isServerVersionAtLeast('0.13.5')) {
    return {
      defaultName: translate('TEXT_MACHINE'),
      sheetTitle: translate('TERMINAL_SHEET.TEXT_TITLE_MACHINE'),
      searchPlaceholder: translate('TERMINAL_SHEET.TEXT_SEARCH_MACHINES'),
      sharedSectionTitle: translate('TERMINAL_SHEET.TEXT_MACHINES'),
      currentLabel: translate('CHAT_SETTINGS_SHEET.TEXT_CURRENT_MACHINE'),
      changeLabel: translate('CHAT_SETTINGS_SHEET.TEXT_CHANGE_MACHINE'),
    };
  }

  return {
    defaultName: translate('TEXT_TERMINAL'),
    sheetTitle: translate('TERMINAL_SHEET.TEXT_TITLE_TERMINAL'),
    searchPlaceholder: translate('TERMINAL_SHEET.TEXT_SEARCH_TERMINALS'),
    sharedSectionTitle: translate('TERMINAL_SHEET.TEXT_TERMINALS'),
    currentLabel: translate('CHAT_SETTINGS_SHEET.TEXT_CURRENT_TERMINAL'),
    changeLabel: translate('CHAT_SETTINGS_SHEET.TEXT_CHANGE_TERMINAL'),
  };
}
