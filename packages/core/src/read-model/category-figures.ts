import type { MinorAmount } from '@repo/types';

import type { Calendar, DayKey } from '../calendar';
import { spendOf } from '../ledger';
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

/** The biggest payment among some spending and the day it was made; the earlier one wins a tie, null with none. */
export function biggestPayment(
  payments: readonly FinanceTransaction[],
  calendar: Calendar,
): { amountMinor: MinorAmount; day: DayKey } | null {
  let best: { amountMinor: MinorAmount; date: string } | null = null;
  for (const payment of payments) {
    const amountMinor = spendOf(payment);
    if (!best || amountMinor > best.amountMinor || (amountMinor === best.amountMinor && payment.transactionDate < best.date))
      best = { amountMinor, date: payment.transactionDate };
  }
  return best ? { amountMinor: best.amountMinor, day: calendar.dayKey(best.date) } : null;
}
