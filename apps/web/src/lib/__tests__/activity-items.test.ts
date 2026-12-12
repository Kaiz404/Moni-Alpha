import { createCalendar, projectFinance, type RawTable } from '@repo/core';
import { describe, expect, it } from 'vitest';
import { activityItems } from '../activity-items';
import { activityCsv, deleteWords } from '../activity-query';
import type { Ledger } from '../ledger/use-ledger';

const projection = projectFinance({
  wallets: { maybank: { id: 'maybank', user_id: 'kai', name: 'Maybank', type: 'bank', currency: 'MYR', initial_balance: '0.00', is_active: true, deleted: false } } as RawTable,
  transactions: {
    dinner: {
      id: 'dinner',
      user_id: 'kai',
      wallet_id: 'maybank',
      type: 'expense',
      amount: '186.40',
      my_share: '93.20',
      split_id: 'split-1',
      currency: 'MYR',
      merchant: 'Kedai Laut',
      transaction_date: '2026-12-05T12:00:00.000Z',
      deleted: false,
    },
  } as RawTable,
  categories: {},
  categoryPrefs: {},
  budgets: {},
  debts: {},
  debtActivities: {},
  proposals: {},
  splits: {},
});
const ledger = { transactions: Object.values(projection.transactionsById), aliases: [], projection, walletNames: { maybank: 'Maybank' }, calendar: createCalendar('Asia/Kuala_Lumpur') } as unknown as Ledger;

describe('a split bill on Activity', () => {
  it('counts the user’s share, as the phone does', () => {
    const items = activityItems(ledger);
    expect(items.map((item) => item.amountMinor)).toEqual([9320]);
    expect(deleteWords(items, 'MYR').line).toBe("December's spending goes down by RM93.20. You can undo it from the toast.");
    expect(activityCsv(items).split('\n')[1]).toBe('2026-12-05,Kedai Laut,,Maybank,Manual,-93.2,MYR');
  });
});
