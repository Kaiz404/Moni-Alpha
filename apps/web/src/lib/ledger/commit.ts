'use client';

import { applyWrites } from '@repo/data';
import {
  projectFinance,
  undoWrites,
  type BudgetRow,
  type LedgerView,
  type PlanContext,
  type Planned,
  type RawTable,
  type ReviewContext,
  type ReviewView,
  type RowWrites,
  type StoredRow,
  type SyncedTable,
} from '@repo/core';
import { dismissToast, forgetUndo, showToast } from '@/components/shell/shell-store';
import { moniStore } from '@/lib/moni-store';

/** Who writes and when, for a plan made now. */
export function planContext(userId: string): PlanContext {
  const store = moniStore();
  return {
    userId,
    now: new Date().toISOString(),
    newId: () => crypto.randomUUID(),
    isMigrated: (migration) => store.isMigrated(migration),
  };
}

/** Who decides on a capture and when, and which of the review migrations the server has. */
export function reviewContext(userId: string): ReviewContext {
  const store = moniStore();
  return {
    ...planContext(userId),
    reviewHistory: store.isMigrated('review_history'),
    autoAddRules: store.isMigrated('review_later_and_auto_add_rules'),
  };
}

/**
 * What a review decision reads: the live wallets, the transactions an attach can reach, and the
 * auto-add rules as the store holds them now.
 */
export function reviewView(view: Pick<LedgerView, 'walletsById' | 'transactionsById'>): ReviewView {
  const rows = (moniStore().autoAddRules$.peek() ?? {}) as Record<string, StoredRow<'auto_add_rules'> | undefined>;
  return {
    walletsById: view.walletsById,
    transactionsById: view.transactionsById,
    autoAddRules: Object.values(rows).filter((row): row is StoredRow<'auto_add_rules'> => Boolean(row)),
  };
}

function snapshot(writes: RowWrites) {
  const store = moniStore();
  const rows = new Map<string, Record<string, unknown> | undefined>();
  for (const { table, id } of [...writes.patch, ...writes.softDelete]) {
    const row = (store.tables[table].peek() as Record<string, Record<string, unknown>> | undefined)?.[id];
    rows.set(`${table}/${id}`, row ? { ...row } : undefined);
  }
  return (table: SyncedTable, id: string) => rows.get(`${table}/${id}`);
}

/**
 * Carries a plan out on the store and says so in a toast whose Undo (or Ctrl Z) writes the rows back,
 * or runs `undo` when putting them back is itself a plan. A plan that needs input or is refused writes
 * nothing; its message shows as an error toast, and the answer is null. A plan's own result may be null
 * too, so a saved plan's result comes wrapped, with the same Undo for a second control (Moni chat's
 * card); `onUndone` runs after either one puts the rows back. An `undo` that throws wrote nothing, so
 * the change can still be undone.
 */
export function commit<Result>(
  plan: Planned<Result>,
  done: string | ((result: Result) => string),
  undo?: (result: Result) => void,
  onUndone?: () => void,
): { result: Result; undo: () => void } | null {
  if (plan.kind === 'needsInput') {
    showToast({ text: plan.field === 'wallet' ? 'Pick a wallet first.' : 'Pick the wallet it went to.', tone: 'error' });
    return null;
  }
  if (plan.kind === 'error') {
    showToast({ text: plan.message, tone: 'error' });
    return null;
  }
  const before = snapshot(plan.writes);
  try {
    applyWrites(moniStore(), plan.writes);
  } catch {
    showToast({ text: "Couldn't save. Try again.", tone: 'error' });
    return null;
  }
  let undone = false;
  const putBack = () => {
    if (undone) return;
    if (undo) undo(plan.result);
    else applyWrites(moniStore(), undoWrites(plan.writes, before, new Date().toISOString()));
    undone = true;
    onUndone?.();
  };
  // Offline the row is safe in this tab's store and syncs on reconnect (W2-States, Connection).
  const text = typeof navigator !== 'undefined' && !navigator.onLine ? "Saved in this tab. Syncs when you're back online." : typeof done === 'string' ? done : done(plan.result);
  const toastId = showToast({ text, tone: 'done', undo: putBack });
  return {
    result: plan.result,
    undo: () => {
      dismissToast(toastId);
      forgetUndo(putBack);
      putBack();
    },
  };
}

/** Writes an Undo that is itself a plan, with no toast of its own; throws why it could not. */
export function applyPlan(plan: Planned<unknown>): void {
  if (plan.kind === 'error') throw new Error(plan.message);
  if (plan.kind === 'needsInput') throw new Error('Pick a wallet first.');
  applyWrites(moniStore(), plan.writes);
}

/** The budget rows as the store holds them this instant, for an Undo that runs after other writes. */
export function budgetRowsNow(): BudgetRow[] {
  return Object.values((moniStore().categoryBudgets$.peek() ?? {}) as Record<string, BudgetRow | undefined>).filter(
    (row): row is BudgetRow => Boolean(row),
  );
}

/** The ledger a plan reads, from the store as it is this instant: for an Undo that runs after other writes. */
export function ledgerViewNow(): LedgerView {
  const store = moniStore();
  const table = (rows: unknown) => ({ ...((rows ?? {}) as RawTable) });
  return projectFinance({
    wallets: table(store.wallets$.peek()),
    transactions: table(store.transactions$.peek()),
    categories: {},
    categoryPrefs: {},
    budgets: {},
    debts: table(store.debts$.peek()),
    debtActivities: table(store.debtActivities$.peek()),
    proposals: {},
    splits: table(store.splits$.peek()),
  });
}
