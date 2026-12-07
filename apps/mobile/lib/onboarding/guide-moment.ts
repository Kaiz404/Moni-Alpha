import { observable, observe } from '@legendapp/state';
import { useValue } from '@legendapp/state/react';

import { preferencesMMKV } from '@/lib/mmkv/preferences';
import { guide$, type GuideNow } from '@/lib/onboarding/guide-store';
import { undoWindowMs } from '@/lib/toast/toast-store';

/**
 * A short celebration in the guide bar's place, from the user's own data: the first entry, the end
 * of the guide, and the first payment Moni catches from a bank alert.
 */
export type GuideMoment =
  | { kind: 'first-entry'; id: number }
  | { kind: 'finished'; id: number }
  | { kind: 'caught'; id: number; app: string | null; open: Caught };

/** What a caught payment opens: the transaction, or Review while it waits there. */
export type Caught = { kind: 'transaction'; id: string } | { kind: 'review'; id: string };

/** How long a moment holds the bar before the guide comes back; a flow-run build holds it longer. */
export const MOMENT_MS = undoWindowMs(3200);

const moment$ = observable<GuideMoment | null>(null);
let nextId = 1;

export function useGuideMoment(): GuideMoment | null {
  return useValue(moment$);
}

export function endGuideMoment(id: number): void {
  if (moment$.peek()?.id === id) moment$.set(null);
}

/** The moment a change in the guide earns, if any. Pure, for the tests. */
export function momentFor(
  before: GuideNow | undefined,
  after: GuideNow,
): 'first-entry' | 'finished' | null {
  if (before?.kind !== 'step' || after.kind === 'off' || after.kind === 'loading') return null;
  if (before.step === 'first_entry' && !(after.kind === 'step' && after.step === 'first_entry'))
    return 'first-entry';
  if (before.step === 'tour_ask_moni' && after.kind === 'finishing') return 'finished';
  return null;
}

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
    if (kind) moment$.set({ kind, id: nextId++ });
  });
}

const caughtKey = (userId: string) => `onboarding.caught-moment.${userId}`;

/**
 * The first payment Moni catches from a bank alert, once per account: only for an account whose
 * guide turned alerts on, so older accounts never see it.
 */
export function celebrateCaught(userId: string, app: string | null, open: Caught): void {
  if (preferencesMMKV.getBoolean(caughtKey(userId))) return;
  preferencesMMKV.set(caughtKey(userId), true);
  moment$.set({ kind: 'caught', id: nextId++, app, open });
}

/** The words a moment says in the bar. */
export function momentText(moment: GuideMoment): string {
  switch (moment.kind) {
    case 'first-entry':
      return "That's your first one";
    case 'finished':
      return "You're all set";
    case 'caught':
      return moment.app ? `Moni caught this from ${moment.app}` : 'Moni caught this from your bank';
  }
}
