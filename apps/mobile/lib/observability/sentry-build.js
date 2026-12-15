/**
 * Whether a build reports to Sentry, decided once when app.config.ts is read (plain CommonJS, because
 * Expo's config loader requires it as is). Without EXPO_PUBLIC_SENTRY_DSN the build has no Sentry
 * plugin and the app never starts the SDK. MoniCat E2E reports only with SENTRY_ENABLE_E2E=1, because its
 * build also reads the daily app's .env.
 *
 * @typedef {{ dsn: string, environment: string }} SentryRuntimeConfig
 * @typedef {{ runtime: SentryRuntimeConfig, plugin: [string, Record<string, unknown>] }} SentryBuild
 */

/**
 * @param {Record<string, string | undefined>} env
 * @returns {SentryBuild | null}
 */
function sentryBuild(env) {
  const dsn = env.EXPO_PUBLIC_SENTRY_DSN?.trim();
  if (!dsn) return null;
  const e2e = env.APP_VARIANT === 'e2e';
  if (e2e && env.SENTRY_ENABLE_E2E !== '1') return null;
  const environment = env.SENTRY_ENVIRONMENT?.trim() || (e2e ? 'e2e' : 'production');
  const organization = env.SENTRY_ORG?.trim();
  const project = env.SENTRY_PROJECT?.trim();
  return {
    runtime: { dsn, environment },
    plugin: [
      '@sentry/react-native/expo',
      {
        // RNSentrySDK.init in MainApplication.onCreate: every process, the headless capture one too.
        // It rethrows on a malformed sentry.options.json, so the options below are the file's only
        // source. Native events (NDK, ANR, Kotlin) never pass scrub.ts; Moni's native modules put no
        // user text in their errors, which must stay true or get a native beforeSend.
        useNativeInit: true,
        url: env.SENTRY_URL?.trim() || 'https://sentry.io/',
        ...(organization ? { organization } : {}),
        ...(project ? { project } : {}),
        // Without a token the upload would fail the release build, so the build skips it.
        disableAutoUpload: !env.SENTRY_AUTH_TOKEN?.trim(),
        // sentry.options.json, which the native SDK reads before any JS runs.
        options: { dsn, environment, sendDefaultPii: false },
      },
    ],
  };
}

module.exports = { sentryBuild };
