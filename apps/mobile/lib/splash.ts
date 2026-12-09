import { requireOptionalNativeModule } from 'expo';
import * as SplashScreen from 'expo-splash-screen';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/**
 * Android fades its native splash over the first screen and never says when the fade ends, so a
 * screen could draw its own cat under the splash's cat (#164). There the native splash is cut
 * instead, onto `SplashVeil`, a drawn copy of it whose fade Moni owns, and `useSplashGone` turns
 * true when that fade ends. Elsewhere the splash is cut with no fade, so it is gone from the start.
 */
/** As app.json's expo-splash-screen plugin draws it, light and dark; a test holds them equal. */
export const SPLASH = { backgroundColor: '#236B47', imageWidth: 200, fadeMs: 400 } as const;

const veiled = Platform.OS === 'android' && requireOptionalNativeModule('ExpoSplashScreen') != null;

let gone = !veiled;
const listeners = new Set<() => void>();

export function holdSplash(): void {
  void SplashScreen.preventAutoHideAsync();
}

/**
 * Whether this root mount gets the veil. A remount with the runtime still warm (Android 11 and
 * older relaunch after Back) comes up under a fresh native splash with its default fade, so it is
 * cut and veiled again.
 */
export function coverSplash(): boolean {
  if (!veiled) return false;
  SplashScreen.setOptions({ duration: 0 });
  gone = false;
  return true;
}

export function hideNativeSplash(): void {
  SplashScreen.hide();
}

export function markSplashGone(): void {
  if (gone) return;
  gone = true;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSplashGone(): boolean {
  return useSyncExternalStore(subscribe, () => gone);
}
