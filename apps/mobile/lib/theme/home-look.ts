import { useSyncExternalStore } from 'react';
import { Uniwind } from 'uniwind';
import {
  DEFAULT_BACKGROUND,
  DEFAULT_THEME,
  darkColors,
  isBackgroundId,
  isThemeId,
  lightColors,
  themes,
  type BackgroundId,
  type ThemeColors,
  type ThemeId,
} from '@repo/design';

import { preferencesMMKV } from '@/lib/mmkv/preferences';
import { mixHex } from '@/lib/theme/glyph-on';

export const HOME_THEME_KEY = 'home-theme';
export const HOME_BACKGROUND_KEY = 'home-background';

/** Home's look on this phone: the theme that colours the field and the accent, and the field's texture. */
export type HomeLook = { theme: ThemeId; background: BackgroundId };

function read(): HomeLook {
  const theme = preferencesMMKV.getString(HOME_THEME_KEY);
  const background = preferencesMMKV.getString(HOME_BACKGROUND_KEY);
  return {
    theme: isThemeId(theme) ? theme : DEFAULT_THEME,
    background: isBackgroundId(background) ? background : DEFAULT_BACKGROUND,
  };
}

let current: HomeLook | null = null;
const listeners = new Set<() => void>();

export function getHomeLook(): HomeLook {
  current ??= read();
  return current;
}

function write(next: HomeLook) {
  current = next;
  for (const listener of listeners) listener();
}

/**
 * The CSS variables a theme sets in one mode. Mint's pressed key is the token's own; another
 * theme's key presses 12% towards its glyph colour.
 */
export function themeVariables(id: ThemeId, mode: 'light' | 'dark'): Record<string, string> {
  const colors: ThemeColors = themes[id][mode];
  const base = mode === 'light' ? lightColors : darkColors;
  return {
    '--color-field-top': colors.fieldTop,
    '--color-field-bottom': colors.fieldBottom,
    '--color-on-field': colors.onField,
    '--color-on-field-2': colors.onField2,
    '--color-field-grain-light': colors.fieldGrainLight,
    '--color-field-grain-dark': colors.fieldGrainDark,
    '--color-mint-key': colors.key,
    '--color-on-mint-key': colors.onKey,
    '--color-mint-key-pressed':
      id === DEFAULT_THEME ? base['mint-key-pressed'] : mixHex(colors.key, colors.onKey, 0.12),
  };
}

function applyTheme(id: ThemeId) {
  Uniwind.updateCSSVariables('light', themeVariables(id, 'light'));
  Uniwind.updateCSSVariables('dark', themeVariables(id, 'dark'));
}

/** Recolours the field and the accent in both modes at once, so every reader updates together. */
export function setHomeTheme(theme: ThemeId): void {
  preferencesMMKV.set(HOME_THEME_KEY, theme);
  applyTheme(theme);
  write({ ...getHomeLook(), theme });
}

export function setHomeBackground(background: BackgroundId): void {
  preferencesMMKV.set(HOME_BACKGROUND_KEY, background);
  write({ ...getHomeLook(), background });
}

/** Called with the stored light or dark preference at startup, before the first paint. */
export function applyStoredHomeTheme(): void {
  const { theme } = getHomeLook();
  if (theme !== DEFAULT_THEME) applyTheme(theme);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useHomeLook(): HomeLook {
  return useSyncExternalStore(subscribe, getHomeLook, getHomeLook);
}

/** For tests: forget the cached look so the next read comes from storage. */
export function resetHomeLookCache(): void {
  current = null;
}
