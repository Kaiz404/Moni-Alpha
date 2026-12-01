import type { CurrencyCode, MinorAmount } from '@repo/types';

import { type Calendar, type DayKey, type MonthKey, dayOfMonth, daysInMonth, monthOf, weekday } from '../calendar';
import { formatMoney, monthShort } from '../glossary';
import { countsAsSpending } from '../ledger';
import { suggestionMonths } from '../money-month/spend-by-month';
import { topMerchants } from './merchants';
import type { FinanceTransaction } from './types';

/** Spending spread over calendar days, quiet days included; today counts as a whole day. */
export type SpendPerDay = {
  spentMinor: MinorAmount;
  days: number;
  perDayMinor: MinorAmount;
  /** The months the days come from, oldest first. */
  months: MonthKey[];
};

export type CategoryPerDay = {
  /** The month on show: up to today in the current month, all its days in a past one. */
  month: SpendPerDay;
  /** The three full months before it, leaving out months before the user's first spending; null with none. */
  before: SpendPerDay | null;
};

function perDay(spentMinor: number, days: number, months: MonthKey[]): SpendPerDay {
  return {
    spentMinor: spentMinor as MinorAmount,
    days,
    perDayMinor: (days ? Math.round(spentMinor / days) : 0) as MinorAmount,
    months,
  };
}

/** A category's average spend a day in a month and over the months before it, in one currency. */
export function categoryPerDay(
  transactions: readonly FinanceTransaction[],
  {
    categoryId,
    month,
    today,
    currency,
    calendar,
  }: { categoryId: string; month: MonthKey; today: DayKey; currency: CurrencyCode; calendar: Calendar },
): CategoryPerDay {
  const current = monthOf(today);
  const days = month === current ? dayOfMonth(today) : month < current ? daysInMonth(month) : 0;
  let spent = 0;
  for (const transaction of transactions) {
    if (transaction.categoryId !== categoryId || transaction.currency !== currency || !countsAsSpending(transaction))
      continue;
    const day = calendar.dayKey(transaction.transactionDate);
    if (monthOf(day) === month && day <= today) spent += Number(transaction.amountMinor);
  }
  const earlier = suggestionMonths(transactions, { month, currency, calendar }, categoryId);
  return {
    month: perDay(spent, days, [month]),
    before: earlier.length
      ? perDay(
          earlier.reduce((sum, entry) => sum + Number(entry.spentMinor), 0),
          earlier.reduce((sum, entry) => sum + daysInMonth(entry.month), 0),
          earlier.map((entry) => entry.month),
        )
      : null,
  };
}

/** "Jul to Sep", "Aug and Sep" or "Sep". */
function monthSpan(months: readonly MonthKey[]): string {
  const first = monthShort(months[0]!);
  const last = monthShort(months[months.length - 1]!);
  if (months.length === 1) return last;
  return months.length === 2 ? `${first} and ${last}` : `${first} to ${last}`;
}

/** "RM4.11 over Jul to Sep": the month's average a day against the months before; null with none before. */
export function perDayVersus({ month, before }: CategoryPerDay, currency: string): string | null {
  if (!before) return null;
  const span = monthSpan(before.months);
  const change = month.perDayMinor - before.perDayMinor;
  if (change === 0) return `Same as ${span}`;
  return `${formatMoney(Math.abs(change), currency)} ${change > 0 ? 'over' : 'under'} ${span}`;
}

export type ShareOfSpend<Key> = { key: Key; spentMinor: MinorAmount };

/** How one category's payments in a month split, for the web's category pane. */
export type CategoryBreakdown = {
  /** Spent on each weekday, Monday first. */
  weekdays: MinorAmount[];
  daysWithSpending: number;
  payments: number;
  perPaymentMinor: MinorAmount | null;
  /** The biggest merchants by name, biggest first. */
  merchants: ShareOfSpend<string>[];
  /** Everything not in `merchants`: smaller merchants and payments with no name. */
  otherMinor: MinorAmount;
  /** Every wallet the payments came from, biggest first. */
  wallets: ShareOfSpend<string>[];
};

/**
 * The split of a category's payments for one month. Pass them under the user's merchant names;
 * `merchantLimit` merchants show by name and the rest fold into `otherMinor`.
 */
export function categoryBreakdown(
  payments: readonly FinanceTransaction[],
  calendar: Calendar,
  merchantLimit: number,
): CategoryBreakdown {
  const weekdays = Array.from({ length: 7 }, () => 0);
  const days = new Set<string>();
  const wallets = new Map<string, number>();
  let total = 0;
  for (const payment of payments) {
    const amount = Number(payment.amountMinor);
    const day = calendar.dayKey(payment.transactionDate);
    weekdays[(weekday(day) + 6) % 7]! += amount;
    days.add(day);
    wallets.set(payment.walletId, (wallets.get(payment.walletId) ?? 0) + amount);
    total += amount;
  }
  const merchants = topMerchants(payments, merchantLimit).merchants.map((merchant) => ({
    key: merchant.name,
    spentMinor: merchant.spentMinor,
  }));
  return {
    weekdays: weekdays as MinorAmount[],
    daysWithSpending: days.size,
    payments: payments.length,
    perPaymentMinor: payments.length ? (Math.round(total / payments.length) as MinorAmount) : null,
    merchants,
    otherMinor: (total - merchants.reduce((sum, merchant) => sum + merchant.spentMinor, 0)) as MinorAmount,
    wallets: [...wallets]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([key, spentMinor]) => ({ key, spentMinor: spentMinor as MinorAmount })),
  };
}
