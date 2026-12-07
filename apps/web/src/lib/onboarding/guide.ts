import { computed, observable, observe } from '@legendapp/state';
import { guideAt, momentFor, type GuideMomentKind, type GuideNow, type GuideScreen } from '@repo/core';
import type { OnboardingMark, OnboardingProgress } from '@repo/types';
import { moniStore } from '@/lib/moni-store';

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
 * Home holds back its cards while the guide is on, as the phone's guided Home does. Unlike the phone it
 * doesn't hold while the first read is out: most accounts are older than onboarding, and a fresh browser
 * has no memo of them yet.
 */
export const guideHolds$ = computed(() => {
  const kind = guide$.get().kind;
  return kind === 'step' || kind === 'finishing';
});

/** What alerts became, when the phone answered them, for the bar that opens the tour. */
export const alertsOutcome$ = computed(() => record$.get()?.progress?.alerts?.outcome ?? null);

let loads = 0;

/**
 * An account whose guide is off stays off: it finished, or it is older than onboarding. The browser
 * remembers that, so such an account never waits on the read or sees Home held for the guide.
 */
const offKey = (userId: string) => `moni-guide-off.${userId}`;

function knownOff(userId: string): boolean {
  try {
    return window.localStorage.getItem(offKey(userId)) === '1';
  } catch {
    return false;
  }
}

function rememberOff(userId: string): void {
  try {
    window.localStorage.setItem(offKey(userId), '1');
  } catch {
    // A private window refuses storage; the next visit reads the record again.
  }
}

/** Reads the record for the account in this tab. The read records `signed_up`, so the server's clock decides who is new. */
export async function loadGuide(userId: string): Promise<void> {
  const load = ++loads;
  if (knownOff(userId)) {
    record$.set({ userId, progress: null, read: 'done' });
    return;
  }
  record$.set({ userId, progress: null, read: 'reading' });
  try {
    const stored = await moniStore().recordOnboardingStep('signed_up');
    if (load !== loads) return;
    record$.set({ userId, progress: stored, read: 'done' });
    if (!stored.signed_up || stored.finished) rememberOff(userId);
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
      if (stored.finished) rememberOff(userId);
      if (record$.peek()?.userId === userId) record$.progress.set({ ...local, ...stored });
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

const LATER_KEY = 'moni-guide-later';

/** Later puts the bar away until the next visit; the guide itself stays where it was. */
export const later$ = observable<boolean>(false);

export function readLater(): void {
  try {
    later$.set(window.sessionStorage.getItem(LATER_KEY) === '1');
  } catch {
    later$.set(false);
  }
}

export function putGuideAway(): void {
  later$.set(true);
  try {
    window.sessionStorage.setItem(LATER_KEY, '1');
  } catch {
    // A private window refuses storage; Later then lasts until the tab reloads.
  }
}
