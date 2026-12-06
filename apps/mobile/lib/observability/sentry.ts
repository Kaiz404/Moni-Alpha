import Constants from 'expo-constants';
import type * as SentrySdk from '@sentry/react-native';

import { canonicalNotificationPackage } from '@/lib/notifications/notification-package-aliases';
import type { CaptureSpan } from './capture-span';
import { scrubBreadcrumb, scrubEvent, scrubTransaction } from './scrub';
import type { SentryRuntimeConfig } from './sentry-build.js';

/**
 * The only module that talks to Sentry. Until `initSentry` finds a DSN in the build, the SDK is never
 * loaded and every call here does nothing, so the app and its tests run as they did without Sentry.
 */

const CAPTURE_SPAN = 'capture.alert';

let sentry: typeof SentrySdk | null = null;

/**
 * Every call into the SDK goes through here. Reporting sits on the capture path (the queue, the
 * headless task), so a throw from Sentry is dropped rather than failing or stalling a capture.
 */
function quietly<T>(call: (sdk: typeof SentrySdk) => T): T | undefined {
  if (!sentry) return undefined;
  try {
    return call(sentry);
  } catch {
    return undefined;
  }
}

export function sentryOptions(config: SentryRuntimeConfig): SentrySdk.ReactNativeOptions {
  return {
    dsn: config.dsn,
    environment: config.environment,
    sendDefaultPii: false,
    // Tracing is off but for the one span per queued alert.
    tracesSampler: ({ name }) => (name === CAPTURE_SPAN ? 1 : 0),
    enableAutoPerformanceTracing: false,
    enableAppStartTracking: false,
    enableNativeFramesTracking: false,
    enableStallTracking: false,
    enableUserInteractionTracing: false,
    enableCaptureFailedRequests: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
    beforeSendTransaction: scrubTransaction,
  };
}

function buildConfig(): SentryRuntimeConfig | null {
  const value: unknown = Constants.expoConfig?.extra?.sentry;
  if (!value || typeof value !== 'object') return null;
  const { dsn, environment } = value as Record<string, unknown>;
  return typeof dsn === 'string' && dsn && typeof environment === 'string'
    ? { dsn, environment }
    : null;
}

/** First thing in index.js, before any headless task registers. Returns whether Sentry is on. */
export function initSentry(config = buildConfig()): boolean {
  if (sentry) return true;
  if (!config) return false;
  try {
    const sdk: typeof SentrySdk = require('@sentry/react-native');
    sdk.init(sentryOptions(config));
    sentry = sdk;
    return true;
  } catch {
    return false;
  }
}

/** The Supabase user id, and nothing else about the user. */
export function setObservedUser(userId: string | null): void {
  quietly((sdk) => sdk.setUser(userId ? { id: userId } : null));
}

/** A throw that Moni catches to keep going, which would otherwise leave no trace. */
export function reportError(error: unknown, where: string): void {
  quietly((sdk) => sdk.captureException(error, { tags: { where } }));
}

export function reportCaptureSpan(span: CaptureSpan): void {
  quietly(
    (sdk) =>
      sdk
        .startInactiveSpan({
          name: CAPTURE_SPAN,
          op: 'capture',
          forceTransaction: true,
          startTime: span.startMs / 1000,
          attributes: span.attributes,
        })
        .end(span.endMs / 1000),
  );
}

/** The last error this process sent, for a report to point at (#195). */
export function lastSentryEventId(): string | null {
  return quietly((sdk) => sdk.lastEventId()) ?? null;
}

/** One issue per bank app: the report carries the package and nothing about the payment. */
export function reportMissedTransaction(packageName: string): void {
  quietly((sdk) => {
    const bankPackage = canonicalNotificationPackage(packageName);
    sdk.captureMessage('Missed transaction reported', {
      level: 'warning',
      tags: { bank_package: bankPackage },
      fingerprint: ['missed-transaction', bankPackage],
    });
  });
}
