import { computed, observable } from '@legendapp/state';
import { useValue } from '@legendapp/state/react';
import { fetchOnboardingProgress } from '@repo/data';
import { guideAt, type Guide } from '@repo/core';
import type { OnboardingMark, OnboardingProgress } from '@repo/types';
import { Platform } from 'react-native';

import { store, transactions$, wallets$ } from '@/lib/store';
import { getRecordValues } from '@/lib/store/helpers';

const DAY_MS = 24 * 60 * 60 * 1000;

type Loaded = { userId: string; createdAt: string | null; progress: OnboardingProgress };

/** The signed-in account's onboarding record, with this phone's own marks laid over it. */
const loaded$ = observable<Loaded | null>(null);

const OFF: Guide = { kind: 'off' };

/**
 * Where the guide stands now. The wallet and the first entry count the moment they are on the
 * phone, ahead of the server's own record of them.
 */
export const guide$ = computed<Guide>(() => {
  const loaded = loaded$.get();
  if (!loaded) return OFF;
  const made = loaded.createdAt ? Date.parse(loaded.createdAt) : Number.NaN;
  return guideAt(loaded.progress, {
    accountNew: Date.now() - made < DAY_MS,
    hasWallet: getRecordValues(wallets$).length > 0,
    hasEntry: getRecordValues(transactions$).length > 0,
    readsAlerts: Platform.OS === 'android',
  });
});

export function useGuide(): Guide {
  return useValue(guide$);
}

/**
 * Reads the record for the account that just signed in. A failed read counts as an empty record,
 * so a new account offline still gets its guide and an older one never does.
 */
export async function loadGuide(user: { id: string; created_at?: string | null }): Promise<void> {
  const progress = await fetchOnboardingProgress(store.supabase).catch(
    (): OnboardingProgress => ({}),
  );
  loaded$.set({ userId: user.id, createdAt: user.created_at ?? null, progress });
}

export function clearGuide(): void {
  loaded$.set(null);
}

/**
 * Marks a step on this phone at once and records it. The server keeps the first answer and ignores
 * a repeat, so a retry is always safe; what it returns replaces the local guess.
 */
export function markGuideStep(...mark: OnboardingMark): void {
  const loaded = loaded$.peek();
  if (!loaded) return;
  const [step, outcome] = mark;
  const entry = {
    at: new Date().toISOString(),
    platform: 'android' as const,
    ...(outcome ? { outcome } : {}),
  };
  loaded$.progress.set({ [step]: entry, ...loaded.progress });
  void store
    .recordOnboardingStep(...mark)
    .then((stored) => {
      const now = loaded$.peek();
      if (now?.userId === loaded.userId) loaded$.progress.set({ ...now.progress, ...stored });
    })
    .catch(() => {});
}

/** What the alerts step became, for the bar that opens the tour. */
export const alertsOutcome$ = computed(() => loaded$.get()?.progress.alerts?.outcome ?? null);

/** The guide as it stands now, for code outside React such as the + chooser. */
export function currentGuide(): Guide {
  return guide$.peek();
}
