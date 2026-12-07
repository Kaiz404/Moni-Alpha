import { observable, observe } from '@legendapp/state';
import { useValue } from '@legendapp/state/react';
import { GUIDE_MOMENTS, momentFor, type GuideNow } from '@repo/core';

import { preferencesMMKV } from '@/lib/mmkv/preferences';
import { guide$ } from '@/lib/onboarding/guide-store';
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

/** How long the finish moment holds the bar before Home comes back; a flow-run build holds it longer. */
export const MOMENT_MS = undoWindowMs(3200);

const moment$ = observable<GuideMoment | null>(null);
let nextId = 1;

export function useGuideMoment(): GuideMoment | null {
  return useValue(moment$);
}

/** The moment in the bar now, for code outside React. */
export function currentMoment(): GuideMoment | null {
  return moment$.peek();
}

export function endGuideMoment(id: number): void {
  if (moment$.peek()?.id === id) moment$.set(null);
}

/**
 * The first entry and a caught payment stay until the user's next tap or scroll, not a timer, so
 * they are read; the finish moment has its timer.
 */
export function holdsUntilTouch(moment: GuideMoment): boolean {
  return moment.kind !== 'finished';
}

const AFTER_TOUCH_MS = 400;

/** Any touch on the tabs. Waits a beat, so a tap on See it still lands on the bar first. */
export function touchedWhileMoment(): void {
  const moment = moment$.peek();
  if (!moment || !holdsUntilTouch(moment)) return;
  setTimeout(() => endGuideMoment(moment.id), AFTER_TOUCH_MS);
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
    case 'finished':
      return GUIDE_MOMENTS[moment.kind];
    case 'caught':
      return moment.app ? `Caught from ${moment.app}` : 'Caught from your bank';
  }
}
