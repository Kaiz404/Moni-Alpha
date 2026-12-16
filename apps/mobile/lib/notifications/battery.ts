import { Platform } from 'react-native';

import { backInMoni } from '@/lib/back-in-moni';
import { openSheet } from '@/lib/sheet/sheet-store';
import { showToast } from '@/lib/toast/toast-store';

import MoniAndroidApps, {
  isMoniAndroidAppsNativeAvailable,
  type AutostartOpened,
} from '../../modules/moni-android-apps';

/** A phone setting Moni can only open, so a sheet says what it is for and which taps change it. */
export type SettingsGuide = 'battery' | 'autostart';

/** `unavailable` also covers an installed build older than the native functions. */
export type BatteryExemption = 'exempt' | 'not_exempt' | 'unavailable';

export async function readBatteryExemption(): Promise<BatteryExemption> {
  const read = MoniAndroidApps.isIgnoringBatteryOptimizationsAsync;
  if (Platform.OS !== 'android' || !isMoniAndroidAppsNativeAvailable() || !read) {
    return 'unavailable';
  }
  try {
    return (await read()) ? 'exempt' : 'not_exempt';
  } catch {
    return 'unavailable';
  }
}

/**
 * MoniCat's App info, falling back to Android's battery list, where the user exempts Moni. Play
 * doesn't let a budgeting app ask directly. False when neither page opened.
 */
export async function openBatterySettings(): Promise<boolean> {
  return MoniAndroidApps.openBatterySettingsAsync();
}

/** `done` when Moni ends up exempt; `skipped` covers Not now, leaving it on Optimized, and phones that can't tell. */
export type BatteryAsk = 'done' | 'skipped';

/**
 * The "Catch every alert" sheet, then MoniCat's App info. Skips the sheet when Moni is already exempt,
 * and reads the setting again once the user is back from settings.
 */
export async function askForBatteryExemption(): Promise<BatteryAsk> {
  const before = await readBatteryExemption();
  if (before !== 'not_exempt') return before === 'exempt' ? 'done' : 'skipped';

  const openSettings = await openSheet({ kind: 'settingsGuide', guide: 'battery' });
  if (!openSettings) return 'skipped';
  const back = backInMoni();
  if (!(await openBatterySettings())) return 'skipped';
  await back;
  return (await readBatteryExemption()) === 'exempt' ? 'done' : 'skipped';
}

const AUTOSTART_BRANDS = new Set(['xiaomi', 'redmi', 'poco']);

/** MIUI and HyperOS have an Autostart setting on top of Android's battery one. */
export function hasAutostartSetting(brand: string | undefined): boolean {
  return AUTOSTART_BRANDS.has(brand?.trim().toLowerCase() ?? '');
}

export function phoneBrand(): string | undefined {
  return Platform.OS === 'android' ? Platform.constants.Brand : undefined;
}

/** A Xiaomi, Redmi or POCO phone, whose MIUI or HyperOS settings differ from stock Android's. */
export function isXiaomiPhone(): boolean {
  return hasAutostartSetting(phoneBrand());
}

/** What to tell the user after asking for Autostart: Moni cannot read the setting itself. */
export function autostartFallbackMessage(opened: AutostartOpened): string | null {
  switch (opened) {
    case 'autostart':
      return null;
    case 'app_details':
      return "This phone has no Autostart page MoniCat can open. Look for Autostart on MoniCat's App info page.";
    case 'none':
      return "MoniCat couldn't open Settings. Open Settings and search for Autostart.";
  }
}

export async function openAutostart(): Promise<void> {
  const fallback = autostartFallbackMessage(await MoniAndroidApps.openAutostartSettingsAsync());
  if (fallback) showToast({ text: fallback });
}

/** The "Turn on Autostart" sheet, then the Autostart page. Moni can't read the setting back. */
export async function askForAutostart(): Promise<void> {
  if (await openSheet({ kind: 'settingsGuide', guide: 'autostart' })) await openAutostart();
}
