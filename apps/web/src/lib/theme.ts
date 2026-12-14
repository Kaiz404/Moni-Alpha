import { FIELD_THEME_SCRIPT } from './appearance';

/** System, the browser's colour scheme, until the user picks light or dark, as on the phone. */
export type ThemePref = 'light' | 'dark' | 'system';

export const THEMES: { pref: ThemePref; label: string }[] = [
  { pref: 'light', label: 'Light' },
  { pref: 'dark', label: 'Dark' },
  { pref: 'system', label: 'System' },
];

export const THEME_KEY = 'moni-theme';

export function parseThemePref(value: string | null): ThemePref {
  return value === 'light' || value === 'dark' ? value : 'system';
}

export function resolveTheme(pref: ThemePref, system: 'light' | 'dark'): 'light' | 'dark' {
  return pref === 'system' ? system : pref;
}

/** The `data-theme` a preference sets on <html>; system sets none, so tokens.css follows the media query. */
export function themeAttribute(pref: ThemePref): 'light' | 'dark' | null {
  return pref === 'system' ? null : pref;
}

/**
 * Runs before first paint so a dark page never flashes light and a saved field theme never flashes Mint.
 * Mirrors parseThemePref and themeAttribute.
 */
export const THEME_SCRIPT = `try{var t=localStorage.getItem('${THEME_KEY}');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}${FIELD_THEME_SCRIPT}`;
