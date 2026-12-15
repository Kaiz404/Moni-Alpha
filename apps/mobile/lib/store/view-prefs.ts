import { useValue } from '@legendapp/state/react';
import { VIEW_PREF_DEFAULTS, type ViewPrefKey, type ViewPrefs } from '@repo/types';

import { store } from '@/lib/store';

/**
 * One remembered view choice (taste rule L14), saved on the account. The account's copy is read from
 * MMKV before the first frame, so a saved pick never flashes the default; only the first launch after
 * sign-in shows the default until the profile lands.
 */
export function useViewPref<K extends ViewPrefKey>(key: K): [ViewPrefs[K], (value: ViewPrefs[K]) => void] {
  const value = useValue(() => store.viewPref(key)) ?? VIEW_PREF_DEFAULTS[key];
  return [value, (next) => store.setViewPref(key, next)];
}
