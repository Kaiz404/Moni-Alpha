import { splitForTransaction } from '@repo/core';

import { financeProjection$ } from '@/lib/finance/projection';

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
