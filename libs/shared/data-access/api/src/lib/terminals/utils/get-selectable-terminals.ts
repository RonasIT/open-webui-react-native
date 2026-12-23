import { FeatureID, isFeatureEnabled } from '@open-webui-react-native/shared/utils/feature-flag';
import { Terminal } from '../models';

// NOTE: The chat input shows these and a message carries only one of them: with the flag off or a failed list none,
// even with a list persisted earlier. As on the web, a row without an id is left out.
export function getSelectableTerminals(terminals: Array<Terminal> | undefined, isListFailed: boolean): Array<Terminal> {
  if (!isFeatureEnabled(FeatureID.TERMINAL) || isListFailed) {
    return [];
  }

  return (terminals ?? []).filter(({ id }) => id);
}
