import { clockTime, dayLabel } from '@repo/core';
import { deviceCalendar } from '@/lib/dates/device-calendar';

/** A capture's date field: `Today, 2:05 pm`, `Tue 13 Oct, 9:12 am`. */
export function dayAndTime(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  return `${dayLabel(deviceCalendar.dayKey(date), deviceCalendar.dayKey(now))}, ${clockTime(date, deviceCalendar)}`;
}
