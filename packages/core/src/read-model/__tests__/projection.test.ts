import { describe, expect, it } from 'vitest';
import { projectFinance, type RawTable } from '../projection';

const user = '00000000-0000-4000-8000-000000000001';

function transaction(walletId: string, date: string, extra: Record<string, unknown> = {}) {
  return {
    user_id: user,
    wallet_id: walletId,
    type: 'expense',
    amount: '10.00',
    currency: 'MYR',
    transaction_date: date,
    created_at: date,
    updated_at: date,
    ...extra,
  };
}

function activity(debtId: string, date: string, extra: Record<string, unknown> = {}) {
  return {
    user_id: user,
    debt_id: debtId,
    kind: 'repayment',
    amount: '5.00',
    activity_date: date,
    created_at: date,
    updated_at: date,
    ...extra,
  };
}

const transactions: RawTable = {
  lunch: transaction('cash', '2026-03-10T04:00:00.000Z'),
  rent: transaction('bank', '2026-03-01T00:00:00.000Z'),
  coffee: transaction('cash', '2026-03-12T01:00:00.000Z'),
  toSavings: transaction('bank', '2026-03-10T04:00:00.000Z', {
    type: 'transfer',
    transfer_to_wallet_id: 'savings',
  }),
  taxi: transaction('cash', '2026-03-10T04:00:00.000Z'),
  salary: transaction('bank', '2026-03-12T01:00:00.000Z', { type: 'income' }),
  topUp: transaction('bank', '2026-03-10T04:00:00.000Z', {
    type: 'transfer',
    transfer_to_wallet_id: 'cash',
  }),
  refund: transaction('cash', '2026-02-20T09:30:00.000Z', { type: 'income' }),
  deleted: transaction('cash', '2026-03-11T00:00:00.000Z', { deleted: true }),
  groceries: transaction('bank', '2026-03-10T04:00:00.000Z'),
  interest: transaction('savings', '2026-03-12T01:00:00.000Z', { type: 'income' }),
  unreadable: transaction('cash', '2026-03-11T00:00:00.000Z', { amount: 'lots' }),
  selfMove: transaction('cash', '2026-03-13T00:00:00.000Z', {
    type: 'transfer',
    transfer_to_wallet_id: 'cash',
  }),
};

const debtActivities: RawTable = {
  second: activity('ali', '2026-03-05T00:00:00.000Z'),
  lent: activity('ali', '2026-03-01T00:00:00.000Z', { kind: 'principal' }),
  sameDay: activity('ali', '2026-03-05T00:00:00.000Z'),
  borrowed: activity('bea', '2026-03-05T00:00:00.000Z', { kind: 'principal' }),
  last: activity('ali', '2026-03-09T00:00:00.000Z'),
  gone: activity('ali', '2026-03-07T00:00:00.000Z', { deleted: true }),
  forgiven: activity('bea', '2026-03-05T00:00:00.000Z', { kind: 'write_off' }),
};

function project() {
  return projectFinance({
    wallets: {},
    transactions,
    categories: {},
    categoryPrefs: {},
    budgets: {},
    debts: {},
    debtActivities,
    proposals: {},
    splits: {},
  });
}

describe('projectFinance', () => {
  it('lists each wallet’s transactions newest first, rows of one instant in table order', () => {
    expect(project().transactionsByWallet).toEqual({
      cash: ['selfMove', 'coffee', 'lunch', 'taxi', 'topUp', 'refund'],
      bank: ['salary', 'toSavings', 'topUp', 'groceries', 'rent'],
      savings: ['interest', 'toSavings'],
    });
  });

  it('lists each debt’s activities newest first, rows of one instant in table order', () => {
    expect(project().debtActivityIdsByDebt).toEqual({
      ali: ['last', 'second', 'sameDay', 'lent'],
      bea: ['borrowed', 'forgiven'],
    });
  });

  it('leaves deleted and unreadable rows out of the rows and the lists', () => {
    const projection = project();
    expect(Object.keys(projection.transactionsById)).toEqual([
      'lunch',
      'rent',
      'coffee',
      'toSavings',
      'taxi',
      'salary',
      'topUp',
      'refund',
      'groceries',
      'interest',
      'selfMove',
    ]);
    expect(Object.keys(projection.debtActivitiesById)).toEqual([
      'second',
      'lent',
      'sameDay',
      'borrowed',
      'last',
      'forgiven',
    ]);
  });
});
