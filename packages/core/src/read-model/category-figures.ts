import type { MinorAmount } from '@repo/types';

import { type Calendar, type DayKey, type MonthKey, addDays, firstDayOf, weekday } from '../calendar';
import type { FinanceTransaction } from './types';

/**
 * Whole percents of the amounts' total that add up to exactly 100 (largest remainder, ties to the
 * earlier entry), for a breakdown whose shares must not read 101%. All zero when the total is zero.
 */
export function percentShares(amounts: readonly number[]): number[] {
  const total = amounts.reduce((sum, amount) => sum + Math.max(0, amount), 0);
  if (total <= 0) return amounts.map(() => 0);
  const exact = amounts.map((amount) => (Math.max(0, amount) * 100) / total);
  const shares = exact.map(Math.floor);
  let left = 100 - shares.reduce((sum, share) => sum + share, 0);
  const order = exact.map((value, index) => ({ index, rest: value - Math.floor(value) })).sort((a, b) => b.rest - a.rest || a.index - b.index);
  for (const { index } of order) {
    if (left <= 0) break;
    shares[index]! += 1;
    left -= 1;
  }
  return shares;
}

/** Spent a day: the amount spread over `days` calendar days, rounded to the cent; nothing with no days. */
export function spendPerDay(spentMinor: number, days: number): MinorAmount {
  return (days > 0 ? Math.round(spentMinor / days) : 0) as MinorAmount;
}

/**
 * A day by weekday: each weekday's spending (Monday first, as `categoryBreakdown` gives it) over how
 * many of that weekday the month has counted, from the 1st through `throughDay`. A weekday the month
 * hasn't reached yet reads nothing.
 */
export function weekdayAverages(weekdays: readonly number[], month: MonthKey, throughDay: number): MinorAmount[] {
  const counts = Array.from({ length: 7 }, () => 0);
  const first = firstDayOf(month);
  for (let date = 0; date < throughDay; date += 1) counts[(weekday(addDays(first, date)) + 6) % 7]! += 1;
  return counts.map((count, index) => spendPerDay(weekdays[index] ?? 0, count));
}

/** The biggest payment among some spending and the day it was made; the earlier one wins a tie, null with none. */
export function biggestPayment(
  payments: readonly FinanceTransaction[],
  calendar: Calendar,
): { amountMinor: MinorAmount; day: DayKey } | null {
  let best: FinanceTransaction | null = null;
  for (const payment of payments) {
    const amount = Number(payment.amountMinor);
    if (
      !best ||
      amount > Number(best.amountMinor) ||
      (amount === Number(best.amountMinor) && payment.transactionDate < best.transactionDate)
    )
      best = payment;
  }
  return best ? { amountMinor: best.amountMinor, day: calendar.dayKey(best.transactionDate) } : null;
}
