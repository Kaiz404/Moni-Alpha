import { computed, observable } from '@legendapp/state';
import { useValue } from '@legendapp/state/react';
import { guideAt, type Guide } from '@repo/core';
import {
  onboardingChoiceStepSchema,
  onboardingOutcomeSchema,
  onboardingProgressSchema,
  onboardingStepSchema,
  type OnboardingMark,
  type OnboardingProgress,
} from '@repo/types';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { z } from 'zod';

import { onboardingMMKV } from '@/lib/mmkv/onboarding';
import { store, transactions$, wallets$ } from '@/lib/store';
import { getRecordValues } from '@/lib/store/helpers';

/** The guide, or `loading` while the first read of an account this phone has no record of is out. */
export type GuideNow = Guide | { kind: 'loading' };

const markSchema = z.union([
  z.tuple([onboardingStepSchema.exclude(['alerts', 'battery'])]),
  z.tuple([onboardingChoiceStepSchema, onboardingOutcomeSchema]),
]);
const pendingSchema = z.object({ mark: markSchema, at: z.string() });
type Pending = z.infer<typeof pendingSchema>;

/** What the phone keeps per account between launches. */
const cachedSchema = z.object({
  progress: onboardingProgressSchema,
  /** Marks made on this phone that the server has not answered yet, oldest first. */
  pending: z.array(pendingSchema).catch([]),
});
type Cached = z.infer<typeof cachedSchema>;

const cacheKey = (userId: string) => `record.${userId}`;

export function readCachedRecord(userId: string): Cached | null {
  const raw = onboardingMMKV.getString(cacheKey(userId));
  if (!raw) return null;
  try {
    const parsed = cachedSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function writeCachedRecord(userId: string, cached: Cached): void {
  onboardingMMKV.set(cacheKey(userId), JSON.stringify(cached));
}

/**
 * The signed-in account's record as this phone knows it. `progress` is null when nothing is known:
 * no cache and no answer from the server yet. `read` is this launch's server read; a failed one
 * leaves the cached record standing, or the guide off when there is none.
 */
type GuideRecord = {
  userId: string;
  progress: OnboardingProgress | null;
  read: 'reading' | 'failed' | 'done';
};

const record$ = observable<GuideRecord | null>(null);

const OFF: Guide = { kind: 'off' };
const LOADING: GuideNow = { kind: 'loading' };

/** A mark laid over the record the way the server keeps it: the first answer to a step stands. */
function withMark(progress: OnboardingProgress, { mark: [step, outcome], at }: Pending): OnboardingProgress {
  return { [step]: { at, platform: 'android', ...(outcome ? { outcome } : {}) }, ...progress };
}

const withPending = (progress: OnboardingProgress, pending: Pending[]) => pending.reduce(withMark, progress);

let last: GuideNow = OFF;
/** The same object for the same place, so a transaction write doesn't wake every guide reader. */
function steady(next: GuideNow): GuideNow {
  const same =
    next.kind === last.kind && (next.kind !== 'step' || (last.kind === 'step' && last.step === next.step));
  if (!same) last = next;
  return last;
}

/**
 * Where the guide stands now. The wallet and the first entry count the moment they are on the
 * phone, ahead of the server's own record of them. An account outside onboarding never reads the
 * tables.
 */
export const guide$ = computed<GuideNow>(() => {
  const record = record$.get();
  if (!record) return steady(OFF);
  const { progress } = record;
  if (!progress) return steady(record.read === 'reading' ? LOADING : OFF);
  if (!progress.signed_up || progress.finished) return steady(OFF);
  return steady(
    guideAt(progress, {
      hasWallet: getRecordValues(wallets$).length > 0,
      hasEntry: getRecordValues(transactions$).length > 0,
      readsAlerts: Platform.OS === 'android',
    }),
  );
});

export function useGuide(): GuideNow {
  return useValue(guide$);
}

/**
 * Off for an account whose record this phone knows. Before the loader's first run on a cold start
 * the record is unknown and `guide$` reads off, which is not the same as being done with it.
 */
const knownOff$ = computed(() => record$.get()?.progress != null && guide$.get().kind === 'off');

/**
 * True once the signed-in account's guide is known to be off and the user has left Moni and come
 * back since it was last on. A system prompt such as Android's notification permission waits for
 * this, so it never covers a guide step or the finish, even on a cold start mid-guide.
 */
export function useGuideSettled(): boolean {
  const kind = useGuide().kind;
  const knownOff = useValue(knownOff$);
  const on = kind === 'step' || kind === 'finishing';
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (on) setHeld(true);
  }, [on]);
  useEffect(() => {
    if (!held || on) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setHeld(false);
    });
    return () => subscription.remove();
  }, [held, on]);
  return knownOff && !held;
}

const isCurrent = (userId: string) => record$.peek()?.userId === userId;

/** Stores the server's answer with this phone's unanswered marks still laid over it. */
function settle(userId: string, stored: OnboardingProgress, pending: Pending[]): void {
  writeCachedRecord(userId, { progress: stored, pending });
  record$.progress.set(withPending(stored, pending));
}

let sending: Promise<unknown> = Promise.resolve();

/** Sends this account's unanswered marks in order, one at a time; stops at the first failure. */
function sendPending(userId: string): Promise<void> {
  const run = sending.then(async () => {
    for (;;) {
      const next = readCachedRecord(userId)?.pending[0];
      if (!next || !isCurrent(userId)) return;
      const stored = await store.recordOnboardingStep(...next.mark);
      if (!isCurrent(userId)) return;
      const left = (readCachedRecord(userId)?.pending ?? []).slice(1);
      settle(userId, stored, left);
    }
  });
  sending = run.catch(() => {});
  return run;
}

let loads = 0;

/**
 * Reads the record for the account that just signed in, starting from what this phone last knew.
 * The read records `signed_up`, so the server's clock alone decides whether the account is new;
 * marks the phone made offline are then sent again.
 */
export async function loadGuide(userId: string): Promise<void> {
  const load = ++loads;
  const cached = readCachedRecord(userId);
  record$.set({
    userId,
    progress: cached ? withPending(cached.progress, cached.pending) : null,
    read: 'reading',
  });
  try {
    const stored = await store.recordOnboardingStep('signed_up');
    if (load !== loads) return;
    settle(userId, stored, readCachedRecord(userId)?.pending ?? []);
    record$.read.set('done');
  } catch {
    if (load === loads) record$.read.set('failed');
    return;
  }
  await sendPending(userId).catch(() => {});
}

/** Reads again after a failed read, and resends unanswered marks after a good one. */
export function retryGuide(): void {
  const record = record$.peek();
  if (!record || record.read === 'reading') return;
  if (record.read === 'failed') void loadGuide(record.userId);
  else void sendPending(record.userId).catch(() => {});
}

export function guideReadFailed(): boolean {
  return record$.peek()?.read === 'failed';
}

export function clearGuide(): void {
  loads += 1;
  record$.set(null);
}

/**
 * Marks a step on this phone at once, keeps it until the server answers, and sends it. The server
 * keeps the first answer and ignores a repeat, so sending again after a restart is always safe.
 */
export function markGuideStep(...mark: OnboardingMark): void {
  const record = record$.peek();
  if (!record?.progress) return;
  const { userId } = record;
  const pending: Pending = { mark, at: new Date().toISOString() };
  const cached = readCachedRecord(userId) ?? { progress: record.progress, pending: [] };
  writeCachedRecord(userId, { ...cached, pending: [...cached.pending, pending] });
  record$.progress.set(withMark(record.progress, pending));
  void sendPending(userId).catch(() => {});
}

/** What the alerts step became, for the bar that opens the tour. */
export const alertsOutcome$ = computed(() => record$.get()?.progress?.alerts?.outcome ?? null);

/** The guide as it stands now, for code outside React such as the + chooser. */
export function currentGuide(): GuideNow {
  return guide$.peek();
}
