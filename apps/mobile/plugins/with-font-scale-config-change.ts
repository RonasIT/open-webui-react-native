import { AndroidConfig, ConfigPlugin, withAndroidManifest } from 'expo/config-plugins';

// NOTE: Without fontScale in configChanges, Android recreates MainActivity when the system font size changes,
// and the app stays on the splash screen.
// Expo loads a config plugin from its default export, so this must stay `export default`.
const withFontScaleConfigChange: ConfigPlugin = (config) =>
  withAndroidManifest(config, (manifestConfig) => {
    const mainActivity = AndroidConfig.Manifest.getMainActivityOrThrow(manifestConfig.modResults);
    const configChanges = mainActivity.$['android:configChanges']?.split('|') ?? [];

    mainActivity.$['android:configChanges'] = [...new Set([...configChanges, 'fontScale'])].join('|');

    return manifestConfig;
  });

export default withFontScaleConfigChange;
