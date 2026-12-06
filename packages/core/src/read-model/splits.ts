import type { SplitPlan } from '@repo/types';

import { isSplitRefusal, planSplit } from '../split/plan';
import type { FinanceDebt, FinanceProjection, FinanceSplit } from './types';

/** The live debts a split made, one per person who owes a part. */
export function debtsOfSplit(view: Pick<FinanceProjection, 'debtsById'>, splitId: string): FinanceDebt[] {
  return Object.values(view.debtsById).filter((debt) => debt.splitId === splitId);
}

export type SplitOfTransaction = {
  split: FinanceSplit;
  /** Null when the bills no longer add up to the definition, for example after a bill's amount changed. */
  plan: SplitPlan | null;
  debts: FinanceDebt[];
};

/** The split a bill is in, its amounts as the bills stand now, and the debts it made. */
export function splitForTransaction(
  projection: Pick<FinanceProjection, 'transactionsById' | 'splitsById' | 'debtsById'>,
  transactionId: string,
): SplitOfTransaction | null {
  const splitId = projection.transactionsById[transactionId]?.splitId;
  const split = splitId ? projection.splitsById[splitId] : undefined;
  if (!split) return null;
  const totals: Record<string, number> = {};
  for (const source of split.definition.sources) {
    const transaction = projection.transactionsById[source.transactionId];
    if (transaction) totals[source.transactionId] = transaction.amountMinor;
  }
  const plan = planSplit(split.definition, totals);
  return { split, plan: isSplitRefusal(plan) ? null : plan, debts: debtsOfSplit(projection, split.id) };
}
