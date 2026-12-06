import type { CurrencyCode, MinorAmount } from '@repo/types';

import { type Calendar, type MonthKey, shiftMonth } from '../calendar';
import { countsAsSpending, spendOf } from '../ledger';
import type { FinanceTransaction } from '../read-model/types';

/** Spending by category over the months up to one month, in one currency. */
export type SpendByMonth = {
  /** Oldest first; the last is the month asked for. */
  months: MonthKey[];
  /** Each category's spend per month, in `months` order. Spending with no category is under `null`. */
  byCategory: Map<string | null, MinorAmount[]>;
  /** Everything spent per month, in `months` order. */
  totals: MinorAmount[];
  /** The first month with any spending in this currency, at any time; null when there is none. */
  firstMonth: MonthKey | null;
};

export function spendByMonth(
  transactions: readonly FinanceTransaction[],
  { month, count, currency, calendar }: { month: MonthKey; count: number; currency: CurrencyCode; calendar: Calendar },
): SpendByMonth {
  const months = Array.from({ length: count }, (_, index) => shiftMonth(month, index - count + 1));
  const slot = new Map(months.map((key, index) => [key, index]));
  const byCategory = new Map<string | null, MinorAmount[]>();
  const totals = months.map(() => 0);
  let firstMonth: MonthKey | null = null;
  for (const transaction of transactions) {
    if (transaction.currency !== currency || !countsAsSpending(transaction)) continue;
    const key = calendar.monthKey(transaction.transactionDate);
    if (firstMonth === null || key < firstMonth) firstMonth = key;
    const index = slot.get(key);
    if (index === undefined) continue;
    const amount = Number(spendOf(transaction));
    totals[index]! += amount;
    const row = byCategory.get(transaction.categoryId) ?? months.map(() => 0 as MinorAmount);
    row[index] = (row[index]! + amount) as MinorAmount;
    byCategory.set(transaction.categoryId, row);
  }
  return { months, byCategory, totals: totals as MinorAmount[], firstMonth };
}

/**
 * The months a budget suggestion starts from: the three full months before `month`, in its
 * currency, leaving out months before the user's first spending. `categoryId` null reads the
 * whole month, for the monthly total.
 */
export function suggestionMonths(
  transactions: readonly FinanceTransaction[],
  { month, currency, calendar }: { month: MonthKey; currency: CurrencyCode; calendar: Calendar },
  categoryId: string | null,
): { month: MonthKey; spentMinor: MinorAmount }[] {
  const history = spendByMonth(transactions, { month: shiftMonth(month, -1), count: 3, currency, calendar });
  const row = categoryId === null ? history.totals : (history.byCategory.get(categoryId) ?? history.totals.map(() => 0 as MinorAmount));
  return history.months.flatMap((key, index) =>
    history.firstMonth !== null && key >= history.firstMonth ? [{ month: key, spentMinor: row[index]! }] : [],
  );
}
