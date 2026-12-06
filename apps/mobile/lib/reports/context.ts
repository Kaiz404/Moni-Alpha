import Constants from 'expo-constants';
import { Platform } from 'react-native';
import {
  REPORT_LINKED_APPS_MAX,
  reportCaptureContextSchema,
  type ReportCaptureContext,
  type ReportContext,
} from '@repo/types';
import { getWaitingCount } from '@/lib/ai/processing-queue';
import { readBatteryExemption } from '@/lib/notifications/battery';
import { readCaptureHealth, sourceHealth } from '@/lib/notifications/capture-health';
import { readLinkedPackagesFromCache } from '@/lib/notifications/linked-packages-cache';
import { canonicalNotificationPackage } from '@/lib/notifications/notification-package-aliases';
import { readNotificationListenerPermission } from '@/lib/notifications/permission';
import { lastSentryEventId } from '@/lib/observability/sentry';

type AndroidConstants = { Release?: string; Manufacturer?: string; Brand?: string; Model?: string };

/** A native read that takes longer than this is left out rather than holding up Send. */
export const CAPTURE_READ_TIMEOUT_MS = 1000;

/**
 * What a report carries without asking: the build, the phone, the page it was sent from, and the last
 * error Sentry sent from this process when there is one.
 */
export function reportContext(route: string, sentryEventId = lastSentryEventId()): ReportContext {
  const config = Constants.expoConfig;
  const sentry = sentryEventId ? { sentryEventId } : {};
  const variant = config?.extra?.appVariant === 'e2e' ? ' e2e' : '';
  if (Platform.OS === 'android') {
    const phone = Platform.constants as AndroidConstants;
    return {
      platform: 'android',
      appVersion: config?.version ? `${config.version}${variant}` : null,
      build: config?.android?.versionCode != null ? String(config.android.versionCode) : null,
      osVersion: phone.Release ? `Android ${phone.Release}, API ${Platform.Version}` : `API ${Platform.Version}`,
      device: [phone.Manufacturer ?? phone.Brand, phone.Model].filter(Boolean).join(' ') || null,
      route,
      ...sentry,
    };
  }
  return {
    platform: Platform.OS === 'ios' ? 'ios' : 'web',
    appVersion: config?.version ? `${config.version}${variant}` : null,
    build: config?.ios?.buildNumber ?? null,
    osVersion: `${Platform.OS} ${Platform.Version}`,
    device: null,
    route,
    ...sentry,
  };
}

/** `reportContext` plus, on Android, how capture stands. Never throws. */
export async function gatherReportContext(route: string): Promise<ReportContext> {
  const context = reportContext(route);
  if (Platform.OS !== 'android') return context;
  const capture = await captureContext();
  return Object.keys(capture).length > 0 ? { ...context, capture } : context;
}

async function captureContext(): Promise<ReportCaptureContext> {
  const [access, battery] = await Promise.all([
    readWithin(readNotificationListenerPermission),
    readWithin(readBatteryExemption),
  ]);
  const capture: ReportCaptureContext = {};
  keep(capture, 'notificationAccess', access === 'authorized' ? true : access === 'denied' ? false : undefined);
  keep(capture, 'batteryExempt', battery === 'exempt' ? true : battery === 'not_exempt' ? false : undefined);
  keep(capture, 'linkedApps', attempt(linkedApps));
  keep(capture, 'queueWaiting', attempt(getWaitingCount));
  return capture;
}

function linkedApps(): NonNullable<ReportCaptureContext['linkedApps']> {
  const health = readCaptureHealth();
  const packages = new Set(readLinkedPackagesFromCache().map(canonicalNotificationPackage));
  return [...packages].slice(0, REPORT_LINKED_APPS_MAX).map((packageName) => ({
    package: packageName,
    lastCapturedAt: sourceHealth(health, packageName).lastCapturedAt,
  }));
}

/** A field goes in only when it read and fits the schema, so one bad read can't fail the send. */
function keep<K extends keyof ReportCaptureContext>(
  capture: ReportCaptureContext,
  key: K,
  value: ReportCaptureContext[K] | undefined,
): void {
  if (value !== undefined && reportCaptureContextSchema.shape[key].safeParse(value).success) capture[key] = value;
}

function attempt<T>(read: () => T): T | undefined {
  try {
    return read();
  } catch {
    return undefined;
  }
}

async function readWithin<T>(read: () => Promise<T>): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), CAPTURE_READ_TIMEOUT_MS);
  });
  try {
    return await Promise.race([read(), timeout]);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}
