export type InstalledAppInfo = {
  packageName: string;
  label: string;
  iconUri: string | null;
};

/** The capture listener's binding. Times are epoch ms, and the last two survive a restart. */
export type ListenerState = {
  /** Bound in this process. A new process starts unbound until Android connects it. */
  connected: boolean;
  /** The first rebind asked for since the listener was last bound. */
  rebindRequestedAt: number | null;
  connectedAt: number | null;
  disconnectedAt: number | null;
};

/** The phone's ring setting. Sounds play only on `normal`. */
export type RingerMode = 'normal' | 'vibrate' | 'silent';

/** Which page `openAutostartSettingsAsync` reached. */
export type AutostartOpened = 'autostart' | 'app_details' | 'none';
