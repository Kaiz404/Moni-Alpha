import { useSyncExternalStore } from 'react';
import { Uniwind } from 'uniwind';
import { preferencesMMKV } from '@/lib/mmkv/preferences';
import { applyStoredHomeTheme } from '@/lib/theme/home-look';
import { markThemeRequested } from '@/lib/theme/theme-commit';

export const THEME_PREFERENCE_KEY = 'theme-preference';

/** Appearance modes. Until the user picks light or dark, the theme follows the phone's setting. */
export type ThemePreference = 'light' | 'dark' | 'system';

const DEFAULT_PREFERENCE: ThemePreference = 'system';

function isThemePreference(value: string | undefined): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

export function getThemePreference(): ThemePreference {
  const stored = preferencesMMKV.getString(THEME_PREFERENCE_KEY);
  return isThemePreference(stored) ? stored : DEFAULT_PREFERENCE;
}

/** Persist preference and apply it through Uniwind immediately. */
export function setThemePreference(preference: ThemePreference): void {
  preferencesMMKV.set(THEME_PREFERENCE_KEY, preference);
  markThemeRequested();
  Uniwind.setTheme(preference);
  for (const listener of listeners) listener();
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The stored preference, live: `system` while the theme follows the phone. */
export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(subscribe, getThemePreference);
}

/** Call once at app startup (before first paint if possible). It also applies Home's stored theme. */
export function applyStoredThemePreference(): void {
  Uniwind.setTheme(getThemePreference());
  applyStoredHomeTheme();
}
