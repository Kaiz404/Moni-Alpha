import { SENTRY_DSN } from '@/lib/sentry';

// Loaded on demand, so without a DSN the browser never downloads or runs the SDK.
if (SENTRY_DSN) {
  const dsn = SENTRY_DSN;
  void import('@/lib/sentry-client').then(({ startBrowserSentry }) => startBrowserSentry(dsn));
}
