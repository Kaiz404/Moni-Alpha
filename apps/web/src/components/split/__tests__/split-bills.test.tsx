import { createCalendar, projectFinance, type RawTable } from '@repo/core';
import type { SplitDefinition } from '@repo/types';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Ledger } from '@/lib/ledger/use-ledger';
import { SplitBills } from '../split-bills';

const USER = 'kai';
const DINNER = '00000000-0000-4000-8000-000000000001';
const SPLIT = '00000000-0000-4000-8000-0000000000a1';

function ledger(definition: SplitDefinition, debts: Record<string, string>): Ledger {
  const projection = projectFinance({
    wallets: { maybank: { id: 'maybank', user_id: USER, name: 'Maybank', type: 'bank', currency: 'MYR', initial_balance: '500.00', is_active: true, deleted: false } } as RawTable,
    transactions: {
      [DINNER]: {
        id: DINNER,
        user_id: USER,
        wallet_id: 'maybank',
        type: 'expense',
        amount: '186.40',
        currency: 'MYR',
        merchant: 'Kedai Laut',
        transaction_date: '2026-12-05T12:00:00.000Z',
        split_id: SPLIT,
        my_share: '62.14',
        deleted: false,
      },
    } as RawTable,
    categories: {},
    categoryPrefs: {},
    budgets: {},
    debts: Object.fromEntries(
      Object.entries(debts).map(([id, name]) => [
        id,
        { id, user_id: USER, counterparty_name: name, direction: 'owed_to_me', currency: 'MYR', status: 'open', split_id: SPLIT, deleted: false },
      ]),
    ) as RawTable,
    debtActivities: {},
    proposals: {},
    splits: { [SPLIT]: { id: SPLIT, user_id: USER, currency: 'MYR', definition, deleted: false } } as RawTable,
  });
  return { projection, calendar: createCalendar('Asia/Kuala_Lumpur'), now: new Date('2026-12-06T12:00:00+08:00'), aliases: [], walletNames: {} } as unknown as Ledger;
}

const partOn = (markup: string) => markup.match(/<b class="num">([^<]+)<\/b>/)?.[1] ?? null;

describe("R2's bills on a split debt", () => {
  it("shows Ben's part after his debt was renamed on Debts", () => {
    const definition: SplitDefinition = {
      currency: 'MYR',
      people: [
        { key: 'me', name: 'Me' },
        { key: 'ben', name: 'Ben' },
        { key: 'mei', name: 'Mei' },
      ],
      sources: [{ transactionId: DINNER, method: 'amounts', amounts: { me: 6640, ben: 10000, mei: 2000 } }],
    };
    const at = ledger(definition, { 'd-ben': 'Benjamin Tan', 'd-mei': 'Mei' });
    expect(partOn(renderToStaticMarkup(<SplitBills ledger={at} debt={at.projection.debtsById['d-ben']!} />))).toBe('RM100.00');
    expect(partOn(renderToStaticMarkup(<SplitBills ledger={at} debt={at.projection.debtsById['d-mei']!} />))).toBe('RM20.00');
  });

  it('tells two people with the same name apart', () => {
    const definition: SplitDefinition = {
      currency: 'MYR',
      people: [
        { key: 'me', name: 'Me' },
        { key: 'sam', name: 'Sam' },
        { key: 'sam-2', name: 'Sam' },
      ],
      sources: [{ transactionId: DINNER, method: 'amounts', amounts: { me: 6640, sam: 10000, 'sam-2': 2000 } }],
    };
    const at = ledger(definition, { 'd-1': 'Sam', 'd-2': 'Sam' });
    expect(partOn(renderToStaticMarkup(<SplitBills ledger={at} debt={at.projection.debtsById['d-1']!} />))).toBe('RM100.00');
    expect(partOn(renderToStaticMarkup(<SplitBills ledger={at} debt={at.projection.debtsById['d-2']!} />))).toBe('RM20.00');
  });
});
