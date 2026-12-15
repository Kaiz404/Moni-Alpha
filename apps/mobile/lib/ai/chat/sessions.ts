import { createCalendar } from '@repo/core';

import { profilePreferences$ } from '@/lib/store';

/** The profile's finance timezone, else the phone's. */
export function financeTimezone(): string {
  return (
    profilePreferences$.peek()?.finance_timezone ||
    Intl.DateTimeFormat().resolvedOptions().timeZone ||
    'UTC'
  );
}

/** The local YYYY-MM-DD a chat began on, which groups it in history. */
export function chatDay(at: string | Date, timeZone: string = financeTimezone()): string {
  return createCalendar(timeZone).dayKey(at);
}

export function todayChatDay(now: Date = new Date()): string {
  return chatDay(now);
}
