import { clockTime } from '@repo/core';
import { deviceCalendar } from '@/lib/dates/device-calendar';

/** Glossary time: "1:30 pm". */
export function chatTime(iso: string): string {
  return clockTime(iso, deviceCalendar);
}
