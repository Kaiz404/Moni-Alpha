import { computed, observable, observe } from '@legendapp/state';
import { useValue } from '@legendapp/state/react';
import { guideAt, momentFor, type GuideMomentKind, type GuideNow, type GuideScreen, type GuideStep } from '@repo/core';
import type { OnboardingMark, OnboardingProgress } from '@repo/types';
import { moniStore } from '@/lib/moni-store';
import type { GuideSeed } from './guide-start';

/**
 * The signed-in account's onboarding record as this tab knows it: null until the first read answers,
 * with this tab's marks laid over the server's answer the moment they are made.
 */
type GuideRecord = { userId: string; progress: OnboardingProgress | null; read: 'reading' | 'failed' | 'done' };

const record$ = observable<GuideRecord | null>(null);

const OFF: GuideNow = { kind: 'off' };
const LOADING: GuideNow = { kind: 'loading' };

const hasRows = (table: Record<string, { deleted?: boolean | null }> | undefined) =>
  Object.values(table ?? {}).some((row) => row && !row.deleted);

/**
 * Where the guide stands. The web turns on no bank alerts, so alerts and battery are skipped, and the
 * wallet and the first entry count the moment they are in the store.
 */
export const guide$ = computed<GuideNow>(() => {
  const record = record$.get();
  if (!record) return OFF;
  if (!record.progress) return record.read === 'reading' ? LOADING : OFF;
  if (!record.progress.signed_up || record.progress.finished) return OFF;
  const store = moniStore();
  return guideAt(record.progress, {
    hasWallet: hasRows(store.wallets$.get()),
    hasEntry: hasRows(store.transactions$.get()),
    readsAlerts: false,
  });
});

/**
 * Home holds back its cards while the guide is on, as the phone's guided Home does, while a newcomer's
 * first read is out (only an account the server counted as new waits on it), and until "You're all set"
 * has played, so the cards come back after the celebration rather than under it.
 */
export const guideHolds$ = computed(() => guide$.get().kind !== 'off' || moment$.get()?.kind === 'finished');

/**
 * Whether Home holds its cards, from the server's seed until this tab has loaded the guide, so the
 * server's HTML and the first client render already show the held Home on a reload mid-guide.
 */
export function useGuideHolds(seed: GuideSeed): boolean {
  const holds = useValue(guideHolds$);
  const loaded = useValue(() => record$.get() !== null);
  return loaded ? holds : seed.kind !== 'off';
}

/** What alerts became, when the phone answered them, for the bar that opens the tour. */
export const alertsOutcome$ = computed(() => record$.get()?.progress?.alerts?.outcome ?? null);

let loads = 0;

/**
 * Starts the guide from where the server's page found it. Only a newcomer is read: the read records
 * `signed_up`, so the server's clock decides who is new.
 */
export async function loadGuide(userId: string, seed: GuideSeed): Promise<void> {
  const load = ++loads;
  if (seed.kind !== 'new') {
    record$.set({ userId, progress: seed.kind === 'on' ? seed.progress : null, read: 'done' });
    return;
  }
  record$.set({ userId, progress: null, read: 'reading' });
  try {
    const stored = await moniStore().recordOnboardingStep('signed_up');
    if (load === loads) record$.set({ userId, progress: stored, read: 'done' });
  } catch {
    if (load === loads) record$.read.set('failed');
  }
}

export function clearGuide(): void {
  loads += 1;
  record$.set(null);
}

/**
 * Marks a step at once and sends it. The server keeps the first answer and ignores a repeat; a send
 * that fails leaves the step to the next read, which resumes from the server's last step.
 */
export function markGuideStep(...mark: OnboardingMark): void {
  const record = record$.peek();
  if (!record?.progress) return;
  const [step, outcome] = mark;
  const local: OnboardingProgress = {
    [step]: { at: new Date().toISOString(), platform: 'web', ...(outcome ? { outcome } : {}) },
    ...record.progress,
  };
  record$.progress.set(local);
  const { userId } = record;
  void moniStore()
    .recordOnboardingStep(...mark)
    .then((stored) => {
      // Merged over what the tab holds now, so an answer that lands after a later mark never steps the guide back.
      const now = record$.peek();
      if (now?.userId === userId) record$.progress.set({ ...now.progress, ...stored });
    })
    .catch(() => {});
}

/** The screen the bar names for a path: the four tab roots. Every other page shows no bar. */
export function guideScreenOf(pathname: string): GuideScreen | null {
  switch (pathname) {
    case '/home':
      return 'home';
    case '/activity':
      return 'activity';
    case '/budget':
      return 'budget';
    case '/debts':
      return 'debts';
    default:
      return null;
  }
}

export const GUIDE_SCREEN_PATH: Record<Exclude<GuideScreen, 'wallet'>, string> = {
  home: '/home',
  activity: '/activity',
  budget: '/budget',
  debts: '/debts',
};

/** A celebration in the bar's place: the first entry and the end of the guide. */
export type GuideMoment = { kind: GuideMomentKind; id: number };

export const moment$ = observable<GuideMoment | null>(null);
let nextMoment = 1;
let watching = false;

/** Starts watching the guide for the moments its steps earn. Safe to call on every mount. */
export function watchGuideMoments(): void {
  if (watching) return;
  watching = true;
  let last: GuideNow | undefined;
  observe(() => {
    const value = guide$.get();
    const kind = momentFor(last, value);
    last = value;
    if (kind) moment$.set({ kind, id: nextMoment++ });
  });
}

export function endGuideMoment(id: number): void {
  if (moment$.peek()?.id === id) moment$.set(null);
}

/**
 * Later puts the bar away for this account while the guide stays on the step it was put away at; once
 * the step moves (the user added their first entry anyway), the guide is back.
 */
const laterKey = (userId: string) => `moni-guide-later.${userId}`;
const laterAt$ = observable<GuideStep | null>(null);

export const later$ = computed(() => {
  const at = laterAt$.get();
  const now = guide$.get();
  return at !== null && now.kind === 'step' && now.step === at;
});

export function readLater(userId: string): void {
  try {
    laterAt$.set((window.localStorage.getItem(laterKey(userId)) as GuideStep | null) ?? null);
  } catch {
    laterAt$.set(null);
  }
}

export function putGuideAway(userId: string, step: GuideStep): void {
  laterAt$.set(step);
  try {
    window.localStorage.setItem(laterKey(userId), step);
  } catch {
    // A private window refuses storage; Later then lasts until the tab reloads.
  }
}
