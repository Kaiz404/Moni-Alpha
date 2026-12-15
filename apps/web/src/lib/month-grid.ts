import { addDays, daysInMonth, firstDayOf, weekday, type DayKey, type MonthKey } from '@repo/core';

export const WEEKDAY_INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

const WEEKS = 6;

/** A month as six weeks from Monday to Sunday, so every month is the same height; days outside it are null. */
export function monthWeeks(month: MonthKey): (DayKey | null)[][] {
  const first = firstDayOf(month);
  const lead = (weekday(first) + 6) % 7;
  const cells: (DayKey | null)[] = [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: daysInMonth(month) }, (_, at) => addDays(first, at)),
  ];
  while (cells.length < WEEKS * 7) cells.push(null);
  return Array.from({ length: WEEKS }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}
