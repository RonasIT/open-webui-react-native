const { withMainActivity } = require('@expo/config-plugins');
const { mergeContents } = require('@expo/config-plugins/build/utils/generateCode');

// NOTE: After Android kills the process, opening the app from Recents replays the share intent the task was
// started with, and expo-sharing attaches the same photos again. Such a start is a restored activity, so its
// share is dropped here, before `super.onCreate(null)` hides the saved state from the library.
const DROP_REPLAYED_SHARE = `    val isRestoredStart = savedInstanceState != null ||
      (intent.flags and android.content.Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0
    val isShare = intent.action == android.content.Intent.ACTION_SEND ||
      intent.action == android.content.Intent.ACTION_SEND_MULTIPLE

    if (isRestoredStart && isShare) {
      intent.action = android.content.Intent.ACTION_MAIN
    }`;

// NOTE: Expo drops `onNewIntent` until the app has loaded, so a share sent to a killed app that is still in
// Recents would be lost. It is handed to expo-sharing here; the app reads it once it has loaded.
const KEEP_EARLY_SHARE = `  override fun onNewIntent(intent: android.content.Intent) {
    if (intent.action == android.content.Intent.ACTION_SEND ||
      intent.action == android.content.Intent.ACTION_SEND_MULTIPLE) {
      expo.modules.sharing.SharingSingleton.intent = intent
    }

    super.onNewIntent(intent)
  }
`;

// Expo loads a config plugin from its default export, so this must stay `module.exports`.
const withShareIntentOnce = (config) =>
  withMainActivity(config, (activityConfig) => {
    const contentsWithoutReplay = mergeContents({
      tag: 'share-intent-once',
      src: activityConfig.modResults.contents,
      newSrc: DROP_REPLAYED_SHARE,
      anchor: /super\.onCreate\(null\)/,
      offset: 0,
      comment: '//',
    }).contents;

    activityConfig.modResults.contents = mergeContents({
      tag: 'share-intent-early',
      src: contentsWithoutReplay,
      newSrc: KEEP_EARLY_SHARE,
      anchor: /override fun getMainComponentName/,
      offset: 0,
      comment: '//',
    }).contents;

    return activityConfig;
  });

module.exports = withShareIntentOnce;
