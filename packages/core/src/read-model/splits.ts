import type { SplitPerson, SplitPlan } from '@repo/types';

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

/**
 * Which person each of a split's debts is for, by debt id. A split stores its people, not their debt ids,
 * so each debt goes to someone owing with its name, one debt a person, and a debt renamed on Debts to
 * whoever owing is left, in order.
 */
export function personByDebt(owing: readonly SplitPerson[], debts: readonly { id: string; counterpartyName: string }[]): Map<string, string> {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const pairs = new Map<string, string>();
  const left = [...owing];
  const take = (debtId: string, index: number) => pairs.set(debtId, left.splice(index, 1)[0]!.key);
  for (const debt of debts) {
    const index = left.findIndex((person) => same(person.name, debt.counterpartyName));
    if (index !== -1) take(debt.id, index);
  }
  for (const debt of debts) if (!pairs.has(debt.id) && left.length) take(debt.id, 0);
  return pairs;
}
