import { useValue } from '@legendapp/state/react';
import { updateProfilePreferences } from '@repo/data';
import { HABIT_DAYS_KEPT, userPreferencesSchema, type HabitRhythm, type UserPreferences } from '@repo/types';

import {
  DEFAULT_REMINDER_TIME,
  DEFAULT_RHYTHM,
  habitChain,
  habitDays,
  withOpenedDay,
  type DayKey,
  type HabitChain,
} from '@repo/core';
import { deviceCalendar } from '@/lib/dates/device-calendar';
import { transactions$ } from '@/lib/finance/selectors';
import { profilePreferences$ } from '@/lib/store';
import { supabase } from '@/lib/supabase/client';
import { listReviewed } from '@/lib/supabase/proposed-transactions';

export type HabitSettings = { rhythm: HabitRhythm; reminderTime: string };

export function habitSettings(preferences: UserPreferences | undefined): HabitSettings {
  return {
    rhythm: preferences?.habit_rhythm ?? DEFAULT_RHYTHM,
    reminderTime: preferences?.habit_reminder_time ?? DEFAULT_REMINDER_TIME,
  };
}

/** The days the user showed up, read from the store. Safe in a reactive selector. */
export function shownUpDays(userId: string | null): DayKey[] {
  return habitDays({
    opened: profilePreferences$.get()?.habit_days ?? [],
    transactions: transactions$({ userId }).get(),
    proposals: listReviewed(),
    calendar: deviceCalendar,
  });
}

/** Settings, the days the user showed up and the chain as of `today`. */
export function useHabit(userId: string | null, today: DayKey): HabitSettings & { days: DayKey[]; chain: HabitChain } {
  const settings = useValue(() => habitSettings(profilePreferences$.get()));
  const days = useValue(() => shownUpDays(userId));
  return { ...settings, days, chain: habitChain(days, settings.rhythm, today) };
}

/** Shows the change at once, then writes it; a failed write puts the old preferences back. */
export async function saveHabitPreferences(patch: Partial<UserPreferences>): Promise<boolean> {
  const previous = profilePreferences$.peek();
  profilePreferences$.set({ ...userPreferencesSchema.parse(previous ?? {}), ...patch });
  try {
    profilePreferences$.set(await updateProfilePreferences(supabase, patch));
    return true;
  } catch {
    profilePreferences$.set(previous);
    return false;
  }
}

/** Opening today's summary counts the day. Offline the write fails and the day is not kept. */
export async function recordSummaryOpened(today: DayKey): Promise<void> {
  const opened = profilePreferences$.peek()?.habit_days ?? [];
  if (opened.includes(today)) return;
  await saveHabitPreferences({ habit_days: withOpenedDay(opened, today, HABIT_DAYS_KEPT) });
}
