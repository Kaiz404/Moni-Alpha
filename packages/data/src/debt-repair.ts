import { planDebtMirrorRepair, toFinanceDebt, toFinanceDebtActivity, toFinanceTransaction } from '@repo/core';

import { applyWrites } from './apply';
import { signedInUserId } from './profile';
import type { MoniStore } from './store';

type Rows = Record<string, Record<string, unknown>> | undefined;

function byId<T extends { id: string }>(rows: Rows, adapt: (row: Record<string, unknown>) => T | null): Record<string, T> {
  return Object.fromEntries(Object.values(rows ?? {}).flatMap((row) => (row && adapt(row)) ?? []).map((item) => [item.id, item]));
}

function plan(store: MoniStore, userId: string) {
  const view = {
    debtsById: byId(store.debts$.peek() as Rows, toFinanceDebt),
    debtActivitiesById: byId(store.debtActivities$.peek() as Rows, toFinanceDebtActivity),
    transactionsById: byId(store.transactions$.peek() as Rows, toFinanceTransaction),
  };
  const planned = planDebtMirrorRepair(view, { userId });
  return planned.kind === 'writes' ? planned.writes.insert : [];
}

/**
 * Makes the cash row of each debt entry whose row an interrupted offline write never made. It waits
 * for this account's pulls of the debts, their entries and transactions, and makes only rows the server
 * holds under no state: one it holds deleted was deleted on purpose, and a create would bring it back.
 * Offline, or with the account gone meanwhile, it makes nothing and the next start tries again.
 */
export async function repairDebtMirrors(store: MoniStore): Promise<number> {
  if (!(await store.whenPulled(['debts', 'debt_activities', 'transactions']))) return 0;
  const userId = await signedInUserId(store.supabase);
  if (!userId) return 0;
  const missing = plan(store, userId);
  if (!missing.length) return 0;
  const asked = new Set(missing.map(({ row }) => row.id));
  const { data, error } = await store.supabase.from('transactions').select('id').in('id', [...asked]);
  if (error || (await signedInUserId(store.supabase)) !== userId) return 0;
  const onServer = new Set(data.map((row) => row.id));
  // Planned again: the ledger may have moved while the server answered.
  const insert = plan(store, userId).filter(({ row }) => asked.has(row.id) && !onServer.has(row.id));
  applyWrites(store, { insert, patch: [], softDelete: [] });
  return insert.length;
}
