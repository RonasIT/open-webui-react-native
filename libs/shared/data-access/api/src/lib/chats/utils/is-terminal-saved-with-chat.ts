import { FeatureID, isFeatureEnabled } from '@open-webui-react-native/shared/utils/feature-flag';
import { isServerVersionAtLeast } from '../../app-configuration/utils/is-server-version-at-least';
import { isTemporaryChatId } from './temporary-chat-id';

// NOTE: Open WebUI 0.12.0–0.13.3 does not keep the Terminal with the chat; remove with 0.13.3 support.
export const isTerminalSavedWithChat = (chatId?: string): boolean =>
  isFeatureEnabled(FeatureID.TERMINAL) && isServerVersionAtLeast('0.13.4') && !isTemporaryChatId(chatId);
