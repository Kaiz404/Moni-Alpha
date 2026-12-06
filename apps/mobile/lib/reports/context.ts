import Constants from 'expo-constants';
import { Platform } from 'react-native';
import type { ReportContext } from '@repo/types';
import { lastSentryEventId } from '@/lib/observability/sentry';

type AndroidConstants = { Release?: string; Manufacturer?: string; Brand?: string; Model?: string };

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
