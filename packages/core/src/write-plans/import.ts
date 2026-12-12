import type { RowInsert, RowWrites, StoredRow, SyncedTable } from './types';

type ImportTable = 'wallets' | 'categories' | 'category_budgets' | 'splits' | 'debts' | 'debt_activities' | 'transactions';

/** Rows an import creates. A wallet from a file without a finish takes the column's default. */
export function planImportRows<T extends ImportTable>(table: T, rows: readonly Record<string, unknown>[]): RowWrites {
  const insert = rows.map((source) => {
    const row: Record<string, unknown> = { ...source };
    if (table === 'wallets' && row.finish == null) delete row.finish;
    // An import row comes from a file `@repo/types` already parsed; the store takes it as its table's row.
    return { table, row: row as StoredRow<SyncedTable> } as RowInsert;
  });
  return { insert, patch: [], softDelete: [] };
}
