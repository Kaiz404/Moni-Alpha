import { splitForTransaction, type FinanceTransaction } from '@repo/core';

import { financeProjection$ } from '@/lib/finance/projection';

/**
 * Money the user paid that a split can take: the same bills `planSplitRecord` accepts.
 */
export function splittable(transaction: FinanceTransaction, userId: string | null): boolean {
  return (
    transaction.userId === userId &&
    transaction.type === 'expense' &&
    !transaction.debtActivityId &&
    !transaction.analysisExcluded &&
    !transaction.balanceCorrection
  );
}

/** The split a bill is in, read inside a `useValue` so the page follows the split and its debts. */
export function liveSplitOf(transactionId: string) {
  return splitForTransaction(
    {
      transactionsById: financeProjection$.transactionsById.get() ?? {},
      splitsById: financeProjection$.splitsById.get() ?? {},
      debtsById: financeProjection$.debtsById.get() ?? {},
    },
    transactionId,
  );
}
