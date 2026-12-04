const { AndroidConfig, withAndroidManifest } = require('@expo/config-plugins');

// NOTE: Without fontScale in configChanges, Android recreates MainActivity when the system font size changes,
// and the app stays on the splash screen.
// Expo loads a config plugin from its default export, so this must stay `module.exports`.
const withFontScaleConfigChange = (config) =>
  withAndroidManifest(config, (manifestConfig) => {
    const mainActivity = AndroidConfig.Manifest.getMainActivityOrThrow(manifestConfig.modResults);
    const configChanges = mainActivity.$['android:configChanges']?.split('|') ?? [];

    mainActivity.$['android:configChanges'] = [...new Set([...configChanges, 'fontScale'])].join('|');

    return manifestConfig;
  });

module.exports = withFontScaleConfigChange;
