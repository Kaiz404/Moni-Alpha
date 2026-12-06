'use client';

import { DEFAULT_BACKGROUND, DEFAULT_THEME, type BackgroundId, type ThemeId } from '@repo/design';
import { useSyncExternalStore } from 'react';
import { FIELD_BACKGROUND_KEY, FIELD_THEME_KEY, fieldThemeAttribute, parseFieldBackground, parseFieldTheme } from '@/lib/customise';

const listeners = new Set<() => void>();
const memory = new Map<string, string>();

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    memory.delete(key);
  } catch {
    // Private windows may refuse storage; the choice still holds for this page.
    memory.set(key, value);
  }
  listeners.forEach((listener) => listener());
}

const stored = (key: string) => memory.get(key) ?? read(key);

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== FIELD_THEME_KEY && event.key !== FIELD_BACKGROUND_KEY) return;
    applyTheme(parseFieldTheme(stored(FIELD_THEME_KEY)));
    onChange();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', onStorage);
  };
}

const snapshot = () => `${parseFieldTheme(stored(FIELD_THEME_KEY))}:${parseFieldBackground(stored(FIELD_BACKGROUND_KEY))}`;

function applyTheme(theme: ThemeId) {
  const attribute = fieldThemeAttribute(theme);
  if (attribute) document.documentElement.dataset.fieldTheme = attribute;
  else delete document.documentElement.dataset.fieldTheme;
}

export function setFieldTheme(theme: ThemeId) {
  applyTheme(theme);
  write(FIELD_THEME_KEY, theme);
}

export function setFieldBackground(background: BackgroundId) {
  write(FIELD_BACKGROUND_KEY, background);
}

/** The field's theme and background this browser keeps. The server renders the defaults. */
export function useCustomise(): { theme: ThemeId; background: BackgroundId } {
  const value = useSyncExternalStore(subscribe, snapshot, () => `${DEFAULT_THEME}:${DEFAULT_BACKGROUND}`);
  const [theme, background] = value.split(':') as [ThemeId, BackgroundId];
  return { theme, background };
}
