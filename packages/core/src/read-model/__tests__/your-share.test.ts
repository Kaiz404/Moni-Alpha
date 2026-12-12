import type { MinorAmount } from '@repo/types';
import { describe, expect, it } from 'vitest';

import { createCalendar } from '../../calendar';
import { spendOf } from '../../ledger';
import { categoryBreakdown } from '../category-breakdown';
import { biggestPayment } from '../category-figures';
import { topMerchants } from '../merchants';
import { projectFinance } from '../projection';
import { monthSpend, totalMinor } from '../report';
import { budgetProgress, categoryExpensesByCurrency, walletBalance } from '../selections';
import type { FinanceTransaction } from '../types';

const KL = createCalendar('Asia/Kuala_Lumpur');
const DINNER = '11111111-1111-4111-8111-111111111111';

const row = (id: string, amount: string, over: Record<string, unknown> = {}) => ({
  id,
  user_id: 'kai',
  wallet_id: 'maybank',
  type: 'expense',
  amount,
  currency: 'MYR',
  category_id: 'food',
  transaction_date: '2026-12-05T20:00:00+08:00',
  ...over,
});

const definition = {
  currency: 'MYR',
  people: [
    { key: 'me', name: 'Me' },
    { key: 'aina', name: 'Aina' },
  ],
  sources: [{ transactionId: DINNER, method: 'evenly', people: ['me', 'aina'] }],
};

const projection = projectFinance({
  wallets: {
    maybank: { id: 'maybank', user_id: 'kai', name: 'Maybank', type: 'bank', currency: 'MYR', initial_balance: '1000.00', is_active: true, display_order: 0 },
  },
  transactions: {
    [DINNER]: row(DINNER, '186.40', { split_id: 's1', my_share: '46.60', merchant: 'Kedai Laut' }),
    coffee: row('coffee', '12.00', { merchant: 'Kopi', transaction_date: '2026-12-04T09:00:00+08:00' }),
    stray: row('stray', '50.00', { my_share: '10.00', merchant: 'Kopi' }),
  },
  categories: { food: { id: 'food', user_id: null, name: 'Food', type: 'expense', is_active: true } },
  categoryPrefs: {},
  budgets: { b1: { id: 'b1', user_id: 'kai', category_id: 'food', currency: 'MYR', amount: '300.00' } },
  debts: {},
  debtActivities: {},
  proposals: {},
  splits: {
    s1: { id: 's1', user_id: 'kai', currency: 'MYR', definition },
    broken: { id: 'broken', user_id: 'kai', currency: 'MYR', definition: { people: [] } },
  },
});
const transactions = Object.values(projection.transactionsById);

describe('your share', () => {
  it('reads my_share only on a row in a split, and keeps the full amount', () => {
    expect(projection.transactionsById[DINNER]).toMatchObject({ amountMinor: 18640, myShareMinor: 4660, splitId: 's1' });
    expect(projection.transactionsById.stray).toMatchObject({ amountMinor: 5000, myShareMinor: null, splitId: null });
  });

  it('keeps a split whose definition parses and drops one that does not', () => {
    expect(Object.keys(projection.splitsById)).toEqual(['s1']);
    expect(projection.splitsById.s1!.definition.people.map((p) => p.name)).toEqual(['Me', 'Aina']);
  });

  it('takes the whole bill from the wallet', () => {
    expect(walletBalance(projection.walletsById.maybank!, transactions)).toBe(100000 - 18640 - 1200 - 5000);
  });

  it('counts your share in Spent by category, budgets and the month report', () => {
    expect(categoryExpensesByCurrency(transactions, projection.categoriesById).MYR?.[0]?.yMinor).toBe(4660 + 1200 + 5000);
    const [food] = budgetProgress({
      categoriesById: projection.categoriesById,
      budgetsById: projection.budgetsById,
      transactions,
      userId: 'kai',
      calendar: KL,
      now: new Date('2026-12-06T10:00:00+08:00'),
    });
    expect(food).toMatchObject({ categoryId: 'food', spentMinor: 10860, remainingMinor: 19140 });
    expect(totalMinor(monthSpend(transactions, '2026-12', 'MYR', KL), 'MYR')).toBe(10860);
  });

  it('counts your share in the merchant list, the category breakdown and the biggest payment', () => {
    expect(topMerchants(transactions, 5).merchants).toEqual([
      { name: 'Kopi', payments: 2, spentMinor: 6200, walletId: 'maybank' },
      { name: 'Kedai Laut', payments: 1, spentMinor: 4660, walletId: 'maybank' },
    ]);
    expect(categoryBreakdown(transactions, KL, 1)).toEqual({
      daysWithSpending: 2,
      payments: 3,
      perPaymentMinor: 3620,
      merchants: [{ key: 'Kopi', spentMinor: 6200 }],
      otherMinor: 4660,
      wallets: [{ key: 'maybank', spentMinor: 10860 }],
    });
    expect(biggestPayment(transactions, KL)).toEqual({ amountMinor: 5000, day: '2026-12-05' });
  });

  it('never counts more than the bill, and only on an expense', () => {
    const bill = (type: FinanceTransaction['type'], share: number) =>
      spendOf({ type, amountMinor: 1000 as MinorAmount, myShareMinor: share as MinorAmount });
    expect([bill('expense', 250), bill('expense', 2500), bill('income', 250)]).toEqual([250, 1000, 1000]);
  });
});
