import type { CurrencyCode, MinorAmount } from '@repo/types';

import { createCalendar } from '../../../calendar';
import type { FactsTransaction } from '../../../money-month/recurring';
import type {
  FinanceDebt,
  FinanceDebtActivity,
  FinanceProjection,
  FinanceTransaction,
  FinanceWallet,
} from '../../../read-model/types';
import { budget, byId, category, MYR, SGD, wallet } from '../../__tests__/chat-rows';
import type { ToolContext } from '../types';

export const USER = 'u1';
export const KL = createCalendar('Asia/Kuala_Lumpur');
/** Sunday 6 December 2026, noon in Kuala Lumpur. */
export const NOW = new Date('2026-12-06T12:00:00+08:00');

export const FOOD = 'c-food';
export const TRANSPORT = 'c-transport';
export const GROCERIES = 'c-groceries';
export const BILLS = 'c-bills';
export const SALARY = 'c-salary';

export const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const pad = (value: number) => String(value).padStart(2, '0');

export function row(
  n: number,
  [month, day]: [number, number],
  amount: number,
  merchant: string | null,
  over: Partial<FinanceTransaction> = {},
): FinanceTransaction {
  const at = new Date(`2026-${pad(month)}-${pad(day)}T12:00:00+08:00`).toISOString();
  return {
    id: id(n),
    userId: USER,
    walletId: 'maybank',
    amountMinor: Math.round(amount * 100) as MinorAmount,
    currency: MYR,
    type: 'expense',
    analysisExcluded: false,
    debtActivityId: null,
    splitId: null,
    myShareMinor: null,
    categoryId: null,
    transferToWalletId: null,
    linkedTransactionId: null,
    description: null,
    merchant,
    notes: null,
    transactionDate: at,
    locationLatitude: null,
    locationLongitude: null,
    locationName: null,
    placeId: null,
    placeCoordsAt: null,
    autoAdded: false,
    balanceCorrection: false,
    receiptImageUrl: null,
    metadata: {},
    createdAt: at,
    updatedAt: at,
    ...over,
  };
}

/**
 * Three months of one MYR user and a little SGD: Netflix monthly since September, Grab rides (one
 * filed under Food), a balance fix and a loan to Ben that stay out of spending, Raj owed RM50.
 */
export const TRANSACTIONS: FinanceTransaction[] = [
  row(1, [9, 8], 54.9, 'Netflix', { categoryId: BILLS }),
  row(2, [10, 8], 54.9, 'Netflix', { categoryId: BILLS }),
  row(3, [11, 3], 12, 'Grab', { categoryId: TRANSPORT }),
  row(4, [11, 8], 54.9, 'Netflix', { categoryId: BILLS }),
  row(5, [11, 10], 18.5, 'Starbucks', { categoryId: FOOD, walletId: 'tng' }),
  row(6, [11, 15], 120.4, 'Tesco', { categoryId: GROCERIES }),
  row(7, [11, 20], 25, 'Grab', { categoryId: FOOD }),
  row(8, [11, 25], 5000, 'Acme Sdn Bhd', { categoryId: SALARY, type: 'income' }),
  row(9, [11, 28], 50, null, { analysisExcluded: true, balanceCorrection: true }),
  row(10, [12, 1], 21, 'Starbucks', {
    categoryId: FOOD,
    walletId: 'tng',
    receiptImageUrl: 'u1/r1.jpg',
  }),
  row(11, [12, 2], 15, 'Grab', { categoryId: FOOD, notes: 'airport run' }),
  row(12, [12, 4], 88.8, 'Tesco', { categoryId: GROCERIES }),
  row(13, [12, 6], 45.9, 'Nasi Kandar Pelita', { categoryId: FOOD }),
  row(14, [12, 6], 20, 'Grab', { categoryId: TRANSPORT }),
  row(15, [12, 6], 100, null, { debtActivityId: 'a-ben', description: 'Lent to Ben' }),
  row(16, [12, 3], 78.4, 'Din Tai Fung', { categoryId: FOOD, currency: SGD, walletId: 'dbs' }),
];

const STAMP = '2026-09-01T00:00:00.000Z';

function debt(
  over: Partial<FinanceDebt> & Pick<FinanceDebt, 'id' | 'counterpartyName' | 'direction'>,
): FinanceDebt {
  return {
    userId: USER,
    currency: MYR,
    dueDate: null,
    note: null,
    status: 'open',
    splitId: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...over,
  };
}

function activity(
  over: Partial<FinanceDebtActivity> &
    Pick<FinanceDebtActivity, 'id' | 'debtId' | 'kind' | 'activityDate'>,
  amount: number,
): FinanceDebtActivity {
  return {
    userId: USER,
    amountMinor: Math.round(amount * 100) as MinorAmount,
    walletId: null,
    cashTransactionId: null,
    note: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...over,
  };
}

const DEBTS = [
  debt({ id: 'd-ben', counterpartyName: 'Ben', direction: 'owed_to_me' }),
  debt({ id: 'd-raj', counterpartyName: 'Raj', direction: 'i_owe', dueDate: '2026-12-20' }),
];

const ACTIVITIES = [
  activity(
    {
      id: 'a-ben',
      debtId: 'd-ben',
      kind: 'principal',
      activityDate: '2026-12-06T04:00:00.000Z',
      walletId: 'maybank',
      cashTransactionId: id(15),
    },
    100,
  ),
  activity(
    { id: 'a-ben-2', debtId: 'd-ben', kind: 'repayment', activityDate: '2026-12-06T06:00:00.000Z' },
    30,
  ),
  activity(
    { id: 'a-raj', debtId: 'd-raj', kind: 'principal', activityDate: '2026-11-01T04:00:00.000Z' },
    50,
  ),
];

export function projectionOf(
  transactions: readonly FinanceTransaction[],
  wallets: readonly FinanceWallet[],
  extra: Partial<FinanceProjection> = {},
): FinanceProjection {
  const transactionsByWallet: Record<string, string[]> = {};
  for (const tx of transactions) (transactionsByWallet[tx.walletId] ??= []).push(tx.id);
  return {
    walletsById: byId([...wallets]),
    transactionsById: byId([...transactions]),
    transactionsByWallet,
    categoriesById: {},
    budgetsById: {},
    debtsById: {},
    debtActivitiesById: {},
    debtActivityIdsByDebt: {},
    proposalsById: {},
    splitsById: {},
    ...extra,
  };
}

const salary = category(SALARY, 'Salary', null);
salary.type = 'income';

export const PROJECTION = projectionOf(
  TRANSACTIONS,
  [
    wallet('maybank', USER, MYR, 2000),
    { ...wallet('tng', USER, MYR, 100), name: 'Touch n Go', type: 'ewallet', displayOrder: 1 },
    { ...wallet('dbs', USER, SGD, 500), name: 'DBS', displayOrder: 2 },
  ].map((w) => (w.id === 'maybank' ? { ...w, name: 'Maybank' } : w)),
  {
    categoriesById: byId([
      category(FOOD, 'Food & Dining', null),
      category(TRANSPORT, 'Transportation', null),
      category(GROCERIES, 'Groceries', null),
      category(BILLS, 'Bills & Utilities', null),
      salary,
    ]),
    budgetsById: byId([budget(USER, FOOD, 600), budget(USER, TRANSPORT, 200)]),
    debtsById: byId(DEBTS),
    debtActivitiesById: byId(ACTIVITIES),
    debtActivityIdsByDebt: { 'd-ben': ['a-ben', 'a-ben-2'], 'd-raj': ['a-raj'] },
  },
);

export const CTX: ToolContext = {
  projection: PROJECTION,
  userId: USER,
  now: NOW,
  calendar: KL,
  mainCurrency: MYR,
  monthlyBudget: '1500',
};

/** A facts-only ledger as the full rows the projection holds. */
export function fromFacts(rows: readonly FactsTransaction[]): FinanceTransaction[] {
  return rows.map((fact, index) => ({
    ...row(1000 + index, [1, 1], 0, null),
    ...fact,
    currency: fact.currency as CurrencyCode,
    createdAt: fact.transactionDate,
    updatedAt: fact.transactionDate,
  }));
}
