import { ME, minorToDecimal, type MinorAmount, type SplitDefinition, type SplitPlan } from '@repo/types';

import { debtsOfSplit } from '../read-model/splits';
import type { FinanceDebt, FinanceTransaction } from '../read-model/types';
import { isSplitRefusal, planSplit } from '../split/plan';
import { activitiesOfDebt, planDebt, planDebtActivityAmount, planDebtDelete, planDebtFields } from './debts';
import {
  planned,
  refused,
  type LedgerView,
  type PlanContext,
  type Planned,
  type RowPatch,
  type RowWrites,
} from './types';

export type SplitResult = { splitId: string };

type Refusal = Extract<Planned, { kind: 'error' }>;

type SplitCandidate = Pick<
  FinanceTransaction,
  'userId' | 'type' | 'debtActivityId' | 'analysisExcluded' | 'balanceCorrection' | 'currency' | 'splitId'
>;

/** Why a bill can't be in this split, or null. A bill may already be in `ownSplitId`, the split being edited. */
function sourceRefusal(
  transaction: SplitCandidate | undefined,
  currency: string,
  ownSplitId: string | null,
  ctx: Pick<PlanContext, 'userId'>,
): string | null {
  if (!transaction) return 'A bill in this split is gone';
  if (transaction.userId !== ctx.userId) return 'Only your own bills can be split';
  if (transaction.type === 'transfer') return "A transfer can't be split";
  if (transaction.type !== 'expense') return 'Only money you paid can be split';
  if (transaction.debtActivityId) return "Money lent or paid back can't be split";
  if (transaction.analysisExcluded) return "A payment kept out of spending can't be split";
  if (transaction.balanceCorrection) return "A balance correction can't be split";
  if (transaction.currency !== currency) return 'Every bill in a split needs the same currency';
  if (transaction.splitId && transaction.splitId !== ownSplitId) return 'This bill is already split';
  return null;
}

/** Money the user paid that a split could take, its own split included: the bills `planSplitRecord` and `planSplitEdit` accept. */
export function canSplitBill(transaction: SplitCandidate, userId: string | null): boolean {
  return userId !== null && sourceRefusal(transaction, transaction.currency, transaction.splitId, { userId }) === null;
}

/** The amounts per person, once every bill passes. */
function planFor(
  definition: SplitDefinition,
  view: Pick<LedgerView, 'transactionsById'>,
  ownSplitId: string | null,
  ctx: Pick<PlanContext, 'userId'>,
): SplitPlan | Refusal {
  for (const source of definition.sources) {
    const why = sourceRefusal(view.transactionsById[source.transactionId], definition.currency, ownSplitId, ctx);
    if (why) return refused(why);
  }
  const totals = Object.fromEntries(
    definition.sources.map((source) => [source.transactionId, view.transactionsById[source.transactionId]!.amountMinor]),
  );
  const plan = planSplit(definition, totals);
  return isSplitRefusal(plan) ? refused(plan.error) : plan;
}

function isRefusal(value: object): value is Refusal {
  return 'kind' in value && value.kind === 'error';
}

/** The newest bill's day, the day the others' debts start. */
function billDate(definition: SplitDefinition, view: Pick<LedgerView, 'transactionsById'>): string {
  return definition.sources
    .map((source) => view.transactionsById[source.transactionId]!.transactionDate)
    .reduce((newest, date) => (date > newest ? date : newest));
}

function sharePatch(transactionId: string, myShareMinor: number | null, splitId: string | null, now: string): RowPatch {
  return {
    table: 'transactions',
    id: transactionId,
    patch: {
      split_id: splitId,
      my_share: myShareMinor === null ? null : minorToDecimal(myShareMinor as MinorAmount),
      updated_at: now,
    },
  };
}

/** Several plans' writes under one result, or the first refusal. */
function together<Result>(plans: Planned<unknown>[], parts: Partial<RowWrites>, result: Result): Planned<Result> {
  const all: RowWrites = { insert: [...(parts.insert ?? [])], patch: [...(parts.patch ?? [])], softDelete: [...(parts.softDelete ?? [])] };
  for (const plan of plans) {
    if (plan.kind !== 'writes') return plan;
    all.insert.push(...plan.writes.insert);
    all.patch.push(...plan.writes.patch);
    all.softDelete.push(...plan.writes.softDelete);
  }
  return planned(all, result);
}

function newDebt(
  person: { name: string },
  amountMinor: number,
  definition: SplitDefinition,
  splitId: string,
  view: LedgerView,
  ctx: PlanContext,
) {
  return planDebt(
    {
      counterpartyName: person.name,
      direction: 'owed_to_me',
      amountMinor: amountMinor as MinorAmount,
      currency: definition.currency,
      activityDate: billDate(definition, view),
      splitId,
    },
    view,
    ctx,
  );
}

const sameDefinition = (a: SplitDefinition, b: SplitDefinition) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Records a split: the split row, your share on each bill, and a record-only debt (no wallet, no cash)
 * owed to you by everyone else with a part. The same split recorded twice writes nothing the second time.
 */
export function planSplitRecord(definition: SplitDefinition, view: LedgerView, ctx: PlanContext): Planned<SplitResult> {
  const already = view.transactionsById[definition.sources[0]?.transactionId ?? '']?.splitId;
  const recorded = already ? view.splitsById[already] : undefined;
  if (recorded && sameDefinition(recorded.definition, definition)) return planned({}, { splitId: recorded.id });
  const plan = planFor(definition, view, null, ctx);
  if (isRefusal(plan)) return plan;
  const splitId = ctx.newId();
  const debts = definition.people
    .filter((person) => person.key !== ME && (plan.totals[person.key] ?? 0) > 0)
    .map((person) => newDebt(person, plan.totals[person.key]!, definition, splitId, view, ctx));
  return together(
    debts,
    {
      insert: [
        {
          table: 'splits',
          row: { id: splitId, user_id: ctx.userId, currency: definition.currency, definition, deleted: false },
        },
      ],
      patch: plan.perSource.map((source) => sharePatch(source.transactionId, source.shares[ME] ?? 0, splitId, ctx.now)),
    },
    { splitId },
  );
}

const nameKey = (name: string) => name.trim().toLowerCase();

/** The split's debt for one person: by the name they had in the split before, else by their name now. */
function debtOfPerson(
  debts: readonly FinanceDebt[],
  before: SplitDefinition,
  person: { key: string; name: string },
): FinanceDebt | undefined {
  const named = (name: string | undefined) => (name ? debts.find((debt) => nameKey(debt.counterpartyName) === nameKey(name)) : undefined);
  return named(before.people.find((p) => p.key === person.key)?.name) ?? named(person.name);
}

/** Whether anything but the opening amount happened on a debt: a repayment or a write-off. */
function hasPayments(debt: FinanceDebt, view: Pick<LedgerView, 'debtActivitiesById'>): boolean {
  return activitiesOfDebt(view, debt.id).some((activity) => activity.kind !== 'principal');
}

/**
 * Rewrites a split to a new definition: your share on each bill (a bill taken out goes back to its full
 * amount), each person's debt to their new total, a debt for someone added, and none for someone taken
 * out. Someone who already paid some back stays: their debt can't drop below what they paid, and they
 * can't be taken out. A split keeps its currency. Editing to what is stored writes nothing.
 */
export function planSplitEdit(
  splitId: string,
  definition: SplitDefinition,
  view: LedgerView,
  ctx: PlanContext,
): Planned<SplitResult> {
  const split = view.splitsById[splitId];
  if (!split) return refused('This split is gone');
  if (definition.currency !== split.currency) return refused('A split keeps its currency');
  const plan = planFor(definition, view, splitId, ctx);
  if (isRefusal(plan)) return plan;

  const patch: RowPatch[] = [];
  const shares = new Map(plan.perSource.map((source) => [source.transactionId, source.shares[ME] ?? 0]));
  for (const [transactionId, share] of shares) {
    const transaction = view.transactionsById[transactionId]!;
    if (transaction.splitId !== splitId || transaction.myShareMinor !== share) patch.push(sharePatch(transactionId, share, splitId, ctx.now));
  }
  for (const transaction of Object.values(view.transactionsById)) {
    if (transaction.splitId === splitId && !shares.has(transaction.id)) patch.push(sharePatch(transaction.id, null, null, ctx.now));
  }
  if (!sameDefinition(split.definition, definition)) {
    patch.push({ table: 'splits', id: splitId, patch: { definition, updated_at: ctx.now } });
  }

  const debts = debtsOfSplit(view, splitId);
  const kept = new Set<string>();
  const plans: Planned<unknown>[] = [];
  for (const person of definition.people) {
    const total = plan.totals[person.key] ?? 0;
    if (person.key === ME || total <= 0) continue;
    const debt = debtOfPerson(debts, split.definition, person);
    if (!debt || kept.has(debt.id)) {
      plans.push(newDebt(person, total, definition, splitId, view, ctx));
      continue;
    }
    kept.add(debt.id);
    if (debt.counterpartyName !== person.name.trim()) plans.push(planDebtFields(debt, { counterpartyName: person.name }, ctx));
    const principal = activitiesOfDebt(view, debt.id).find((activity) => activity.kind === 'principal');
    if (!principal) plans.push(refused(`${debt.counterpartyName}'s debt has no amount`));
    else if (principal.amountMinor !== total) plans.push(planDebtActivityAmount(debt, principal.id, total as MinorAmount, view, ctx));
  }
  for (const debt of debts) {
    if (kept.has(debt.id)) continue;
    if (hasPayments(debt, view)) return refused(`${debt.counterpartyName} has paid some back, so they stay in the split`);
    plans.push(planDebtDelete(debt, view, ctx));
  }
  return together(plans, { patch }, { splitId });
}

/**
 * Takes a split back: each bill counts in full again, and the split and its debts go. Refused while
 * someone has paid some back, since their repayment moved real money. A split already gone writes nothing.
 */
export function planSplitUndo(splitId: string, view: LedgerView, ctx: PlanContext): Planned<null> {
  if (!view.splitsById[splitId]) return planned({}, null);
  const debts = debtsOfSplit(view, splitId);
  const paid = debts.find((debt) => hasPayments(debt, view));
  if (paid) return refused(`${paid.counterpartyName} has paid some back. Remove their payment first.`);
  const patch = Object.values(view.transactionsById)
    .filter((transaction) => transaction.splitId === splitId)
    .map((transaction) => sharePatch(transaction.id, null, null, ctx.now));
  return together(
    debts.map((debt) => planDebtDelete(debt, view, ctx)),
    { patch, softDelete: [{ table: 'splits', id: splitId, at: ctx.now }] },
    null,
  );
}
