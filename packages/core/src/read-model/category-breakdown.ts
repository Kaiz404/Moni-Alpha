import type { MinorAmount } from '@repo/types';

import type { Calendar } from '../calendar';
import { spendOf } from '../ledger';
import { topMerchants } from './merchants';
import type { FinanceTransaction } from './types';

export type ShareOfSpend<Key> = { key: Key; spentMinor: MinorAmount };

/** How one category's payments in a month split, for the web's category pane. */
export type CategoryBreakdown = {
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
  const days = new Set<string>();
  const wallets = new Map<string, number>();
  let total = 0;
  for (const payment of payments) {
    const amount = Number(spendOf(payment));
    days.add(calendar.dayKey(payment.transactionDate));
    wallets.set(payment.walletId, (wallets.get(payment.walletId) ?? 0) + amount);
    total += amount;
  }
  const merchants = topMerchants(payments, merchantLimit).merchants.map((merchant) => ({
    key: merchant.name,
    spentMinor: merchant.spentMinor,
  }));
  return {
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
