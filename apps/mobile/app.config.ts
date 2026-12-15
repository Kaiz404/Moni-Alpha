import type { ExpoConfig } from 'expo/config';
import appJson from './app.json';
import { sentryBuild } from './lib/observability/sentry-build.js';

function googleIosUrlScheme(): string | undefined {
  const explicit = process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME?.trim();
  if (explicit) return explicit;

  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  if (!webClientId?.endsWith('.apps.googleusercontent.com')) return undefined;

  const clientPrefix = webClientId.replace('.apps.googleusercontent.com', '');
  return `com.googleusercontent.apps.${clientPrefix}`;
}

type UpdateChannel = 'production' | 'preview' | 'e2e';

// The EAS Update channel this build asks for. build-apk.sh sets MONI_UPDATE_CHANNEL for the daily app's
// builds (preview, and production for Play); a build without one, such as CI's debug APK, never updates.
function updateChannel(env: NodeJS.ProcessEnv): UpdateChannel | null {
  if (env.APP_VARIANT === 'e2e') return 'e2e';
  const channel = env.MONI_UPDATE_CHANNEL?.trim();
  if (!channel) return null;
  if (channel === 'production' || channel === 'preview') return channel;
  throw new Error(`MONI_UPDATE_CHANNEL must be production or preview, not "${channel}"`);
}

const daily = appJson.expo as ExpoConfig;
const e2eId = 'com.monicat.android.e2e';
// The e2e build installs beside the daily app, so it needs its own package and
// schemes; a shared `monicat://` would make Android ask which app opens the link.
// The old `moni` schemes stay so links and QR codes made for older builds still open.
const base: ExpoConfig =
  process.env.APP_VARIANT === 'e2e'
    ? {
        ...daily,
        name: 'MoniCat E2E',
        scheme: ['monicat-e2e', 'moni-e2e'],
        android: { ...daily.android, package: e2eId },
        ios: { ...daily.ios, bundleIdentifier: e2eId },
        extra: { ...daily.extra, appVariant: 'e2e' },
      }
    : daily;
const sentry = sentryBuild(process.env);
const channel = updateChannel(process.env);
const projectId = (daily.extra as { eas: { projectId: string } }).eas.projectId;
const iosUrlScheme = googleIosUrlScheme();
const androidGoogleMapsApiKey = process.env.ANDROID_GOOGLE_MAPS_API_KEY?.trim();
const iosGoogleMapsApiKey = process.env.IOS_GOOGLE_MAPS_API_KEY?.trim();

const googleSignInPlugin: [string, { iosUrlScheme: string }] | string =
  iosUrlScheme != null
    ? ['@react-native-google-signin/google-signin', { iosUrlScheme }]
    : '@react-native-google-signin/google-signin';

const googleMapsConfig: Record<string, string> = {};
if (androidGoogleMapsApiKey) {
  googleMapsConfig.androidGoogleMapsApiKey = androidGoogleMapsApiKey;
}
if (iosGoogleMapsApiKey) {
  googleMapsConfig.iosGoogleMapsApiKey = iosGoogleMapsApiKey;
}
const googleMapsPlugin: [string, Record<string, string>] = ['react-native-maps', googleMapsConfig];
const basePluginsWithoutGoogleMaps = (base.plugins ?? []).filter(
  // app.json can list it as a bare string too. Run with no key, the plugin removes the key the other added.
  (plugin) => (Array.isArray(plugin) ? plugin[0] : plugin) !== 'react-native-maps',
);

export default {
  expo: {
    ...base,
    extra: { ...base.extra, ...(sentry ? { sentry: sentry.runtime } : {}) },
    // eas update:embedded:upload resolves the fingerprint policy to the native placeholder
    // "file:fingerprint", not the hash, so android.sh passes the AAB's own runtime for that command.
    runtimeVersion: process.env.MONI_EMBEDDED_RUNTIME ?? { policy: 'fingerprint' },
    // Checked at launch in the background and run from the next launch, so the first open never waits.
    updates: {
      url: `https://u.expo.dev/${projectId}`,
      enabled: channel !== null,
      requestHeaders: channel ? { 'expo-channel-name': channel } : {},
      checkAutomatically: 'ON_LOAD',
      fallbackToCacheTimeout: 0,
    },
    plugins: [
      ...basePluginsWithoutGoogleMaps,
      googleMapsPlugin,
      'expo-font',
      'expo-image',
      'expo-secure-store',
      'expo-status-bar',
      'expo-web-browser',
      '@react-native-vector-icons/ionicons',
      '@react-native-vector-icons/feather',
      '@react-native-vector-icons/fontawesome6',
      '@react-native-vector-icons/material-design-icons',
      googleSignInPlugin,
      ...(sentry ? [sentry.plugin] : []),
    ],
  },
} satisfies { expo: ExpoConfig };
