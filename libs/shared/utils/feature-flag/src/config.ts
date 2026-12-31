import { AppEnvName } from '@open-webui-react-native/shared/utils/app-env';
import { FeatureID } from './enums';

export const featureFlagConfig: Record<FeatureID, AppEnvName> = {
  [FeatureID.TERMINAL]: 'production',
  [FeatureID.VOICE_MODE]: 'production',
};
