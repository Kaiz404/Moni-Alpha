'use client';

import { useValue } from '@legendapp/state/react';
import type { ViewPrefKey, ViewPrefs } from '@repo/types';
import { useShellApi } from '@/components/shell/shell-context';
import { moniStore } from '@/lib/moni-store';

/**
 * One remembered view choice (taste rule L14), saved on the account. Until the store's pull lands it
 * reads the choices the server rendered the page with, so a saved pick never flashes the default.
 */
export function useViewPref<K extends ViewPrefKey>(key: K): [ViewPrefs[K], (value: ViewPrefs[K]) => void] {
  const rendered = useShellApi().user.viewPrefs[key];
  const value = useValue(() => (typeof window === 'undefined' ? undefined : moniStore().viewPref(key))) ?? rendered;
  return [value, (next) => moniStore().setViewPref(key, next)];
}
