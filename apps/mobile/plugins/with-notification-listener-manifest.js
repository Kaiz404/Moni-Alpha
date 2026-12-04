/**
 * Config plugin that:
 *  1. Lets the app's allowBackup win the AndroidManifest merge over a library's.
 *  2. Declares Android 11+ visibility of launchable apps, so a wallet can link any app on the
 *     phone (moni-android-apps). An intent query, because Play restricts QUERY_ALL_PACKAGES.
 *  3. Removes expo-location's LocationTaskService, which it merges even with its foreground
 *     service off. Moni never starts location updates, and Play reviews every location service.
 */
const { withAndroidManifest } = require('expo/config-plugins');

const LOCATION_TASK_SERVICE = 'expo.modules.location.services.LocationTaskService';

const LAUNCHER_INTENT = {
  action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
  category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }],
};

function isLauncherQuery(intent) {
  return (
    intent.action?.[0]?.$?.['android:name'] === 'android.intent.action.MAIN' &&
    intent.category?.[0]?.$?.['android:name'] === 'android.intent.category.LAUNCHER'
  );
}

function ensureLauncherVisibility(manifestRoot) {
  manifestRoot.queries = manifestRoot.queries ?? [];
  if (manifestRoot.queries.some((block) => block.intent?.some(isLauncherQuery))) return;
  manifestRoot.queries.push({ intent: [LAUNCHER_INTENT] });
}

function setListenerManifestEntries(manifest) {
  // ── 1. tools namespace + allowBackup fix ──────────────────────────────────
  manifest.manifest.$ = manifest.manifest.$ ?? {};
  manifest.manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';

  // ── 2. Package visibility for the app picker ─────────────────────────────
  // Without this, PackageManager filters other apps out on API 30+.
  ensureLauncherVisibility(manifest.manifest);

  const application = manifest.manifest.application?.[0];
  if (application) {
    application.$ = application.$ ?? {};
    const existing = application.$['tools:replace'];
    if (existing) {
      if (!existing.split(',').map((s) => s.trim()).includes('android:allowBackup')) {
        application.$['tools:replace'] = `${existing}, android:allowBackup`;
      }
    } else {
      application.$['tools:replace'] = 'android:allowBackup';
    }

    // ── 3. Drop expo-location's location foreground service ─────────────────
    application.service = application.service ?? [];
    if (!application.service.some((s) => s.$?.['android:name'] === LOCATION_TASK_SERVICE)) {
      application.service.push({
        $: { 'android:name': LOCATION_TASK_SERVICE, 'tools:node': 'remove' },
      });
    }
  }

  return manifest;
}

function withNotificationListenerManifest(config) {
  return withAndroidManifest(config, (cfg) => {
    cfg.modResults = setListenerManifestEntries(cfg.modResults);
    return cfg;
  });
}

module.exports = withNotificationListenerManifest;
module.exports.setListenerManifestEntries = setListenerManifestEntries;
