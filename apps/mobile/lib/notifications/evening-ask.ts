import * as Notifications from 'expo-notifications';
import { z } from 'zod';

import { preferencesMMKV } from '@/lib/mmkv/preferences';
import { openSheet } from '@/lib/sheet/sheet-store';

/** From this hour Moni may ask about the evening reminder (engagement.md: on the first evening). */
const EVENING_HOUR = 17;

/**
 * Visits with the guide off before the ask: the first one is the return straight after the finish
 * or a sign-in, which never asks.
 */
const VISITS_BEFORE_ASK = 2;

const stateSchema = z.object({ visits: z.number(), asked: z.boolean() });
type AskState = z.infer<typeof stateSchema>;

const keyOf = (userId: string) => `evening-ask.${userId}`;

const FRESH: AskState = { visits: 0, asked: false };

function read(userId: string): AskState {
  const raw = preferencesMMKV.getString(keyOf(userId));
  if (!raw) return FRESH;
  try {
    const parsed = stateSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : FRESH;
  } catch {
    return FRESH;
  }
}

function write(userId: string, state: AskState): void {
  preferencesMMKV.set(keyOf(userId), JSON.stringify(state));
}

/**
 * Counts one visit: Moni opened or came back to the front with the guide off, not straight after
 * signing in. True when the evening reminder should be asked now.
 */
export function countVisit(userId: string, now: Date): boolean {
  const state = read(userId);
  if (state.asked) return false;
  const visits = state.visits + 1;
  write(userId, { ...state, visits });
  return visits >= VISITS_BEFORE_ASK && now.getHours() >= EVENING_HOUR;
}

/**
 * The evening reminder ask, once per account: Moni's sheet with the reminder time, then Android's
 * notification prompt only on Yes. A phone that already allows notifications, or can't ask again,
 * shows nothing.
 */
export async function askForEveningReminder(userId: string, time: string): Promise<void> {
  const current = await Notifications.getPermissionsAsync();
  write(userId, { ...read(userId), asked: true });
  if (current.granted || !current.canAskAgain) return;
  const yes = await openSheet({
    kind: 'confirm',
    title: `Remind you at ${time}?`,
    message: "Moni sends today's spending at this time.",
    confirmLabel: 'Yes',
    cancelLabel: 'Not now',
  });
  if (yes) await Notifications.requestPermissionsAsync();
}
