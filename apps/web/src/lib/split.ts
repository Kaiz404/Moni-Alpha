import { amountsLeft, canSplitBill, formatMoney, type FinanceTransaction, type SplitDraft } from '@repo/core';

/** The pinned bar's words for the state the split is in. */
export function recordBlocker(draft: SplitDraft): string | null {
  if (draft.people.length < 2) return 'Add who was there';
  for (const bill of draft.bills) {
    if (bill.method === 'items' && !bill.items?.length) return 'Add the items';
    const left = amountsLeft(bill);
    if (bill.method === 'amounts' && left !== 0) return `${formatMoney(Math.abs(left), draft.currency)} ${left > 0 ? 'left to split' : 'too much'}`;
  }
  return null;
}

type Splittable = Pick<FinanceTransaction, 'id' | 'userId' | 'type' | 'currency' | 'debtActivityId' | 'analysisExcluded' | 'balanceCorrection' | 'splitId'>;

/** The bills a selection can split together: each one a bill a split can take, not split yet, in the first one's currency. */
export function splittable(transactions: readonly Splittable[], userId: string): string[] {
  const own = transactions.filter((transaction) => canSplitBill(transaction, userId) && !transaction.splitId);
  return own.filter((transaction) => transaction.currency === own[0]?.currency).map((transaction) => transaction.id);
}
