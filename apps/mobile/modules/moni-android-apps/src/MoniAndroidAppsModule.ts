import { Platform } from 'react-native';
import { requireNativeModule } from 'expo';

import type { AutostartOpened, InstalledAppInfo, ListenerState, RingerMode } from './MoniAndroidApps.types';

const stub = {
  async getInstalledAppsAsync(_packageNames: string[]): Promise<InstalledAppInfo[]> {
    return [];
  },
  async getAppInfoAsync(_packageName: string): Promise<InstalledAppInfo | null> {
    return null;
  },
  listLaunchableAppsAsync: undefined as (() => Promise<InstalledAppInfo[]>) | undefined,
  setKeyboardPansWindowAsync: undefined as ((pans: boolean) => Promise<void>) | undefined,
  hasGoogleMapsKey: undefined as (() => boolean) | undefined,
  isIgnoringBatteryOptimizationsAsync: undefined as (() => Promise<boolean>) | undefined,
  async openBatterySettingsAsync(): Promise<boolean> {
    return false;
  },
  async openAutostartSettingsAsync(): Promise<AutostartOpened> {
    return 'none';
  },
  getListenerPermissionAsync: undefined as (() => Promise<'authorized' | 'denied'>) | undefined,
  getRingerMode: undefined as (() => RingerMode) | undefined,
  getListenerState: undefined as (() => ListenerState) | undefined,
  /** Asks Android to bind the listener when access is on and it is not bound. True when asked. */
  requestListenerRebind: undefined as (() => boolean) | undefined,
  openListenerSettings: undefined as (() => boolean) | undefined,
  /**
   * Notifications whose capture task Android refused to start, as the listener's JSON payloads.
   * They stay in the native inbox until `ackCaptureInbox` names them.
   */
  peekCaptureInbox: undefined as (() => string[]) | undefined,
  /** Removes payloads from the native inbox once they are in the queue. */
  ackCaptureInbox: undefined as ((payloads: string[]) => void) | undefined,
  /**
   * Starts the `MoniQueueRun` headless task, which lasts as long as the queue run, so React Native
   * keeps JS timers going with Moni in the background. True when asked.
   */
  startQueueRunTask: undefined as (() => boolean) | undefined,
};

export type MoniAndroidAppsModule = typeof stub;

let nativeAvailable = false;

function loadModule(): MoniAndroidAppsModule {
  if (Platform.OS !== 'android') return stub;
  try {
    const mod = requireNativeModule<MoniAndroidAppsModule>('MoniAndroidApps');
    nativeAvailable = true;
    return mod;
  } catch {
    nativeAvailable = false;
    return stub;
  }
}

const module = loadModule();

export function isMoniAndroidAppsNativeAvailable(): boolean {
  return nativeAvailable;
}

export default module;
