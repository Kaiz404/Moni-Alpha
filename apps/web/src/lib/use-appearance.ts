'use client';

import type { BackgroundId, ThemeId } from '@repo/design';
import { useSyncExternalStore } from 'react';
import {
  DEFAULT_APPEARANCE,
  FIELD_BACKGROUND_KEY,
  FIELD_THEME_KEY,
  fieldThemeAttribute,
  parseFieldBackground,
  parseFieldTheme,
  type Appearance,
} from './appearance';

const listeners = new Set<() => void>();
/** Private windows may refuse storage; a pick still holds for this page. */
const memory = new Map<string, string>();
let current: Appearance | null = null;

function stored(key: string): string | null {
  if (memory.has(key)) return memory.get(key)!;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function snapshot(): Appearance {
  current ??= { theme: parseFieldTheme(stored(FIELD_THEME_KEY)), background: parseFieldBackground(stored(FIELD_BACKGROUND_KEY)) };
  return current;
}

function changed() {
  current = null;
  listeners.forEach((listener) => listener());
}

function applyTheme(theme: ThemeId) {
  const attribute = fieldThemeAttribute(theme);
  if (attribute) document.documentElement.dataset.fieldTheme = attribute;
  else delete document.documentElement.dataset.fieldTheme;
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    memory.delete(key);
  } catch {
    memory.set(key, value);
  }
  changed();
}

/** A pick in another tab. A null key is that tab clearing storage. */
function onStorage(event: StorageEvent) {
  if (event.key !== null && event.key !== FIELD_THEME_KEY && event.key !== FIELD_BACKGROUND_KEY) return;
  changed();
  applyTheme(snapshot().theme);
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener('storage', onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener('storage', onStorage);
  };
}

export function setFieldTheme(theme: ThemeId) {
  applyTheme(theme);
  write(FIELD_THEME_KEY, theme);
}

export function setFieldBackground(background: BackgroundId) {
  write(FIELD_BACKGROUND_KEY, background);
}

/** The field's theme and background this browser keeps. The server renders the defaults. */
export function useAppearance(): Appearance {
  return useSyncExternalStore(subscribe, snapshot, () => DEFAULT_APPEARANCE);
}
