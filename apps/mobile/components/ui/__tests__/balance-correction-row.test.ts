import { decimalToMinor } from '@repo/types';
import { rowAmount, rowMeta } from '@/components/ui/transaction-row';
import { expense } from '@/lib/wallets/__tests__/balance-fixture';
import { transactionRow } from '@repo/core';

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
}));

const lookups = { categoriesById: {}, walletNames: { maybank: 'Maybank' } };

describe('transactionRow for a balance correction', () => {
  it('reads Balance correction, not in budgets, whatever the stored title', () => {
    const row = transactionRow(
      expense('c1', '2026-10-14T06:06:00.000Z', {
        merchant: null,
        description: 'Balance adjustment',
        amountMinor: decimalToMinor('3.60'),
        analysisExcluded: true,
        balanceCorrection: true,
      }),
      lookups,
    );
    expect([row.title, rowMeta(row, 'category'), rowAmount(row)]).toEqual([
      'Balance correction',
      'Not in budgets, Maybank',
      '−RM3.60',
    ]);
  });
});

describe('rowMeta for a row titled by its category', () => {
  it('leads with the wallet, so the category is said once', () => {
    const row = transactionRow(
      expense('t1', '2026-10-14T06:06:00.000Z', {
        merchant: null,
        description: null,
        categoryId: 'food',
        amountMinor: decimalToMinor('12.00'),
      }),
      { ...lookups, categoriesById: { food: { name: 'Food & Dining', icon: null, color: null } } },
    );
    expect([row.title, rowMeta(row, 'category')]).toEqual(['Food & Dining', 'Maybank']);
  });
});
