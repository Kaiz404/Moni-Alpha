import type { StoredRow } from '@repo/core';
import {
  createDebtActivityInputSchema,
  createDebtInputSchema,
  decimalToMinor,
  type Debt,
  type DebtActivity,
  type DebtActivityKind,
  type DebtDirection,
  type MinorAmount,
} from '@repo/types';
import {
  debtBalance,
  planDebt,
  planDebtActivity,
  planDebtActivityAmount,
  planDebtActivityDelete,
  planDebtDelete,
  planDebtEdit,
  planDebtMirrorRepair,
  toFinanceDebt,
  toFinanceDebtActivity,
  type DebtActivityInput,
  type NewDebt,
} from '@repo/core';
import { debtActivities$, debts$ } from '@/lib/store';
import { getRecordValues } from '@/lib/store/helpers';
import { commit, commitUndoable, ledgerView, planContext } from '@/lib/store/writes';
import { getUserId } from '@/lib/supabase/client';
import { showToast } from '@/lib/toast/toast-store';

type DebtRow = StoredRow<'debts'>;
type ActivityRow = StoredRow<'debt_activities'>;

function normalizeCurrency(value: unknown): string | null {
  const currency = String(value ?? '')
    .trim()
    .toUpperCase();
  return /^[A-Z]{3}$/.test(currency) ? currency : null;
}


export async function getDebts(): Promise<Debt[]> {
  const userId = await getUserId();
  if (!userId) return [];
  return getRecordValues<DebtRow>(debts$)
    .filter((row) => row.user_id === userId)
    .flatMap((row) => toFinanceDebt(row) ?? []);
}

export async function getDebtById(id: string): Promise<Debt | null> {
  return (await getDebts()).find((debt) => debt.id === id) ?? null;
}

export async function getDebtActivities(debtId?: string): Promise<DebtActivity[]> {
  const userId = await getUserId();
  if (!userId) return [];
  return activitiesOf(userId, debtId);
}

function activitiesOf(userId: string, debtId?: string): DebtActivity[] {
  return getRecordValues<ActivityRow>(debtActivities$)
    .filter((row) => row.user_id === userId && (!debtId || row.debt_id === debtId))
    .flatMap((row) => toFinanceDebtActivity(row) ?? [])
    .sort((a, b) => b.activityDate.localeCompare(a.activityDate));
}

async function addActivity(debt: Debt, data: DebtActivityInput): Promise<DebtActivity> {
  const ctx = await planContext();
  return commit(planDebtActivity(debt, data, ledgerView(), ctx)).activity;
}

export async function createDebt(data: NewDebt): Promise<Debt> {
  const parsed = createDebtInputSchema.safeParse(data);
  if (!parsed.success) throw new Error(parsed.error.errors[0]?.message ?? 'Invalid debt');
  const ctx = await planContext().catch(() => {
    throw new Error('Not authenticated');
  });
  return commit(planDebt(parsed.data, ledgerView(), ctx)).debt;
}

/** In-place edits on the debt page. Money never changes here; it moves through activities. */
export function updateDebt(
  id: string,
  patch: {
    counterpartyName?: string;
    note?: string | null;
    dueDate?: string | null;
  },
): void {
  const view = ledgerView();
  const debt = view.debtsById[id];
  if (!debt) throw new Error('This debt is gone');
  commit(
    planDebtEdit(
      debt,
      {
        ...(patch.counterpartyName !== undefined && { counterpartyName: patch.counterpartyName.trim().slice(0, 120) }),
        ...(patch.note !== undefined && { note: patch.note?.trim() || null }),
        ...(patch.dueDate !== undefined && { dueDate: patch.dueDate }),
      },
      view,
      { now: new Date().toISOString() },
    ),
  );
}

export async function addDebtPrincipal(
  debt: Debt,
  amountMinor: MinorAmount,
  walletId: string | null,
  note?: string | null,
) {
  const parsed = createDebtActivityInputSchema.safeParse({
    kind: 'principal',
    amountMinor,
    walletId,
    note,
  });
  if (!parsed.success) throw new Error(parsed.error.errors[0]?.message ?? 'Invalid debt activity');
  return addActivity(debt, parsed.data);
}
export async function repayDebt(
  debt: Debt,
  amountMinor: MinorAmount,
  walletId: string | null,
  note?: string | null,
) {
  const parsed = createDebtActivityInputSchema.safeParse({
    kind: 'repayment',
    amountMinor,
    walletId,
    note,
  });
  if (!parsed.success) throw new Error(parsed.error.errors[0]?.message ?? 'Invalid debt activity');
  return addActivity(debt, parsed.data);
}
export async function writeOffDebt(debt: Debt, note?: string | null) {
  const activities = await getDebtActivities(debt.id);
  return addActivity(debt, {
    kind: 'write_off',
    amountMinor: debtBalance(activities),
    note,
  });
}

export function deleteDebtActivity(debt: Debt, activityId: string): void {
  commit(planDebtActivityDelete(debt, activityId, ledgerView(), { now: new Date().toISOString() }));
}

/**
 * Changes what one entry moved, with its wallet row, in one write. Hands back the Undo, itself a plan
 * against the ledger as it is then, so an entry recorded since can't leave less than nothing owed.
 */
export function editDebtActivityAmount(debt: Debt, activityId: string, amountMinor: MinorAmount): () => void {
  const before = ledgerView().debtActivitiesById[activityId]?.amountMinor;
  const change = (to: MinorAmount) =>
    commit(planDebtActivityAmount(debt, activityId, to, ledgerView(), { now: new Date().toISOString() }));
  change(amountMinor);
  return () => {
    if (before === undefined) return;
    try {
      change(before);
    } catch (error) {
      showToast({ text: error instanceof Error ? error.message : "Couldn't undo that", tone: 'removed' });
    }
  };
}

/**
 * Deletes the debt with every entry on it and the wallet rows they moved, in one write. Hands back the
 * Undo that brings all of them back.
 */
export function deleteDebt(debt: Debt): () => void {
  return commitUndoable(planDebtDelete(debt, ledgerView(), { now: new Date().toISOString() })).undo;
}

/** Idempotently reconstruct a missing local cash mirror after an interrupted offline write. */
export async function reconcileDebtTransactions(): Promise<number> {
  const userId = await getUserId();
  if (!userId) return 0;
  return commit(planDebtMirrorRepair(ledgerView(), { userId })).repaired;
}
