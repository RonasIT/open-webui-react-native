import { FeatureID, isFeatureEnabled } from '@open-webui-react-native/shared/utils/feature-flag';
import { isServerVersionAtLeast } from '../../app-configuration/utils/is-server-version-at-least';

// NOTE: Open WebUI 0.12.0–0.13.4 does not hold a folder's chats to the folder's Terminal; remove with 0.13.4 support.
export const isFolderTerminalSupported = (): boolean =>
  isFeatureEnabled(FeatureID.TERMINAL) && isServerVersionAtLeast('0.13.5');
