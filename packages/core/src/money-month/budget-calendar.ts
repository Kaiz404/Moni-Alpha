import type { MinorAmount, UpcomingBill } from '@repo/types';

import {
  addDays,
  type Calendar,
  type DayKey,
  dayOfMonth,
  daysInMonth,
  firstDayOf,
  type MonthKey,
  weekday,
} from '../calendar';
import { formatMoney } from '../glossary';
import { countsAsSpending, spendOf } from '../ledger';
import type { FinanceCategory, FinanceTransaction } from '../read-model/types';

/** Six rows of seven, Monday first (`SX7-111`). */
export const CALENDAR_TILES = 42;

/** The window the pace falls back to when no budget sets one (owner, 2 Dec 2026). */
export const PACE_AVERAGE_DAYS = 30;

/** One category's share of a day, as a slice of the tile's height from the bottom. */
export type CalendarBand = {
  categoryId: string | null;
  color: string | null;
  spentMinor: MinorAmount;
  /** Of the whole tile, 0 to 1. */
  height: number;
};

export type CalendarBill = {
  bill: UpcomingBill;
  icon: string | null;
  color: string | null;
};

export type CalendarTile =
  /** A day of the month before or after, drawn faint. */
  | { kind: 'outside'; day: DayKey; date: number }
  /** A day still to come. */
  | { kind: 'ahead'; day: DayKey; date: number; bill: CalendarBill | null }
  | {
      kind: 'counted';
      day: DayKey;
      date: number;
      spentMinor: MinorAmount;
      /** Biggest first, stacked from the bottom; together they fill `min(spent, 2 × pace) ÷ (2 × pace)`. */
      bands: CalendarBand[];
      /** Spent past twice the pace: the tile is full and its corner is broken. */
      overflow: boolean;
      /** Spent over the pace: the amount pill turns Coral. */
      overPace: boolean;
      bill: CalendarBill | null;
    };

export type BudgetCalendarInput = {
  month: MonthKey;
  /** The last counted day: today in the current month, the last day otherwise. */
  throughDay: number;
  /** The month's spending in one currency (`monthSpend`). */
  spend: readonly FinanceTransaction[];
  categoriesById: Record<string, Pick<FinanceCategory, 'icon' | 'color'>>;
  /** Null when there is nothing to compare against: tiles then fill against the month's biggest day. */
  paceMinor: MinorAmount | null;
  bills: readonly UpcomingBill[];
  calendar: Calendar;
};

/**
 * The daily pace the calendar measures days against: the month's budget over its days, else the
 * average spend a day over the 30 days that end on `through` (owner, 2 Dec 2026). Null when neither
 * has anything to say.
 */
export function calendarPace({
  evenPaceMinor,
  transactions,
  currency,
  through,
  calendar,
}: {
  evenPaceMinor: MinorAmount | null;
  transactions: readonly FinanceTransaction[];
  currency: string;
  through: DayKey;
  calendar: Calendar;
}): MinorAmount | null {
  if (evenPaceMinor !== null && evenPaceMinor > 0) return evenPaceMinor;
  const from = addDays(through, 1 - PACE_AVERAGE_DAYS);
  let total = 0;
  for (const transaction of transactions) {
    if (transaction.currency !== currency || !countsAsSpending(transaction)) continue;
    const day = calendar.dayKey(transaction.transactionDate);
    if (day >= from && day <= through) total += Number(spendOf(transaction));
  }
  const average = Math.floor(total / PACE_AVERAGE_DAYS);
  return average > 0 ? (average as MinorAmount) : null;
}

/** The month as 42 tiles, Monday first, each counted day split into its categories' bands. */
export function budgetCalendar({
  month,
  throughDay,
  spend,
  categoriesById,
  paceMinor,
  bills,
  calendar,
}: BudgetCalendarInput): CalendarTile[] {
  const first = firstDayOf(month);
  const length = daysInMonth(month);
  const lead = (weekday(first) + 6) % 7;

  const byDay = new Map<number, Map<string | null, number>>();
  for (const transaction of spend) {
    const date = dayOfMonth(calendar.dayKey(transaction.transactionDate));
    const categories = byDay.get(date) ?? new Map<string | null, number>();
    categories.set(
      transaction.categoryId,
      (categories.get(transaction.categoryId) ?? 0) + Number(spendOf(transaction)),
    );
    byDay.set(date, categories);
  }
  const totals = new Map(
    [...byDay].map(([date, categories]) => [date, [...categories.values()].reduce((a, b) => a + b, 0)]),
  );
  const full =
    paceMinor !== null && paceMinor > 0 ? 2 * paceMinor : Math.max(0, ...totals.values());

  const billByDay = new Map<number, CalendarBill>();
  for (const bill of bills) {
    if (bill.status !== 'due' || !bill.dueDate.startsWith(month)) continue;
    const date = dayOfMonth(bill.dueDate);
    if (billByDay.has(date)) continue;
    const category = bill.categoryId ? categoriesById[bill.categoryId] : undefined;
    billByDay.set(date, { bill, icon: category?.icon ?? null, color: category?.color ?? null });
  }

  return Array.from({ length: CALENDAR_TILES }, (_, index): CalendarTile => {
    const day = addDays(first, index - lead);
    const date = dayOfMonth(day);
    if (index < lead || index >= lead + length) return { kind: 'outside', day, date };
    const bill = billByDay.get(date) ?? null;
    if (date > throughDay) return { kind: 'ahead', day, date, bill };
    const spent = totals.get(date) ?? 0;
    const fill = full > 0 ? Math.min(spent, full) / full : 0;
    const bands = [...(byDay.get(date) ?? [])]
      .sort(([, a], [, b]) => b - a)
      .map(([categoryId, amount]) => ({
        categoryId,
        color: categoryId ? (categoriesById[categoryId]?.color ?? null) : null,
        spentMinor: amount as MinorAmount,
        height: (fill * amount) / spent,
      }));
    return {
      kind: 'counted',
      day,
      date,
      spentMinor: spent as MinorAmount,
      bands,
      overflow: full > 0 && spent > full,
      overPace: paceMinor !== null && spent > paceMinor,
      bill,
    };
  });
}

/** A tile's amount pill: whole money, "1.2k" from a thousand. */
export function compactAmount(minor: number): string {
  const whole = Math.round(minor / 100);
  if (whole < 1000) return String(whole);
  return `${(Math.round(whole / 100) / 10).toFixed(1).replace(/\.0$/, '')}k`;
}

/** The picked day's line under its date: "5 payments, RM330.70 over RM110 a day", "Nothing spent", "Due". */
export function calendarDayLine(
  tile: CalendarTile,
  payments: number,
  paceMinor: MinorAmount | null,
  currency: string,
): string {
  if (tile.kind === 'ahead') return tile.bill ? 'Due' : 'Nothing spent yet';
  if (tile.kind === 'outside' || payments === 0) return 'Nothing spent';
  const count = payments === 1 ? '1 payment' : `${payments} payments`;
  if (paceMinor === null) return count;
  const diff = tile.spentMinor - paceMinor;
  return `${count}, ${formatMoney(Math.abs(diff), currency)} ${diff > 0 ? 'over' : 'under'} ${formatMoney(paceMinor, currency, { whole: true })} a day`;
}
