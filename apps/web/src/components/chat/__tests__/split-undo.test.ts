import { observable } from '@legendapp/state';
import { createCalendar, planDebtActivity, projectFinance, type RawTable } from '@repo/core';
import type { CurrencyCode, MinorAmount, SplitDefinition } from '@repo/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatMessage } from '@/lib/chat-thread';
import type { Ledger } from '@/lib/ledger/use-ledger';

const USER = 'kai';
const DINNER = '00000000-0000-4000-8000-000000000001';
const NOW = new Date('2026-12-06T12:00:00+08:00');

function freshTables() {
  return {
    wallets: observable<Record<string, Record<string, unknown>>>({
      maybank: { id: 'maybank', user_id: USER, name: 'Maybank', type: 'bank', currency: 'MYR', initial_balance: '500.00', is_active: true, deleted: false },
    }),
    transactions: observable<Record<string, Record<string, unknown>>>({
      [DINNER]: {
        id: DINNER,
        user_id: USER,
        wallet_id: 'maybank',
        type: 'expense',
        amount: '186.40',
        currency: 'MYR',
        merchant: 'Kedai Laut',
        category_id: 'food',
        transaction_date: '2026-12-05T12:00:00.000Z',
        deleted: false,
      },
    }),
    debts: observable<Record<string, Record<string, unknown>>>({}),
    debt_activities: observable<Record<string, Record<string, unknown>>>({}),
    splits: observable<Record<string, Record<string, unknown>>>({}),
  };
}
let tables = freshTables();

vi.mock('@/lib/moni-store', () => ({
  moniStore: () => ({
    tables,
    wallets$: tables.wallets,
    transactions$: tables.transactions,
    debts$: tables.debts,
    debtActivities$: tables.debt_activities,
    splits$: tables.splits,
    isMigrated: () => true,
    profilePreferences$: { peek: () => null },
  }),
}));
vi.mock('@/lib/ai', () => ({ currentAiConsent: vi.fn(), changeAiConsent: vi.fn(), webAiClient: vi.fn() }));
const toasts: { text: string; tone: string }[] = [];
vi.mock('@/components/shell/shell-store', async (actual) => {
  const real = await actual<typeof import('@/components/shell/shell-store')>();
  return { ...real, showToast: (toast: Parameters<typeof real.showToast>[0]) => (toasts.push({ text: toast.text, tone: toast.tone }), real.showToast(toast)) };
});

const { recordSplitCard, undoSplitCard } = await import('../ask');
const { commit, planContext } = await import('@/lib/ledger/commit');
const { editSplit, recordSplit } = await import('@/lib/ledger/splits');
const { recordedSplit } = await import('@/lib/chat-agent');
const { setShell, undoToast } = await import('@/components/shell/shell-store');

function ledger(): Ledger {
  const projection = projectFinance({
    wallets: { ...tables.wallets.peek() } as RawTable,
    transactions: { ...tables.transactions.peek() } as RawTable,
    categories: { food: { id: 'food', user_id: null, name: 'Food', type: 'expense', icon: 'food', color: 'coral', is_active: true, deleted: false } } as RawTable,
    categoryPrefs: {},
    budgets: {},
    debts: { ...tables.debts.peek() } as RawTable,
    debtActivities: { ...tables.debt_activities.peek() } as RawTable,
    proposals: {},
    splits: { ...tables.splits.peek() } as RawTable,
  });
  return {
    userId: USER,
    currency: 'MYR' as CurrencyCode,
    now: NOW,
    calendar: createCalendar('Asia/Kuala_Lumpur'),
    projection,
    transactions: Object.values(projection.transactionsById),
    aliases: [],
    walletNames: { maybank: 'Maybank' },
  } as unknown as Ledger;
}

const withBen: SplitDefinition = {
  currency: 'MYR',
  people: [
    { key: 'me', name: 'Me' },
    { key: 'ben', name: 'Ben' },
  ],
  sources: [{ transactionId: DINNER, method: 'evenly', people: ['me', 'ben'] }],
};

const card: Extract<ChatMessage, { kind: 'split' }> = {
  id: 's1',
  at: NOW.toISOString(),
  role: 'moni',
  kind: 'split',
  reply: '',
  definition: withBen,
  previous: null,
  state: { phase: 'open' },
};
const liveDebts = () => Object.values(tables.debts.peek()).filter((debt) => !debt.deleted);
const liveActivities = () => Object.values(tables.debt_activities.peek()).filter((activity) => !activity.deleted);
const liveSplits = () => Object.values(tables.splits.peek()).filter((split) => !split.deleted);

beforeEach(() => {
  tables = freshTables();
  toasts.length = 0;
  setShell({ chat: [card] });
});

describe("the split card's Undo after the split changed elsewhere", () => {
  it('refuses once Ben has paid some back, and leaves the split, his debt and his payment', () => {
    recordSplitCard('s1', ledger());
    const [ben] = Object.values(ledger().projection.debtsById);
    commit(
      planDebtActivity(ben!, { kind: 'repayment', amountMinor: 2000 as MinorAmount, walletId: null, activityDate: '2026-12-06' }, ledger().projection, planContext(USER)),
      'Recorded RM20.00',
    );
    undoSplitCard('s1', ledger());

    expect(toasts.at(-1)).toEqual({ text: 'Ben has paid some back. Remove their payment first.', tone: 'error' });
    expect(liveSplits().length).toBe(1);
    expect(liveDebts().map((debt) => debt.counterparty_name)).toEqual(['Ben']);
    expect(liveActivities().map((activity) => activity.kind).sort()).toEqual(['principal', 'repayment']);
  });

  it('takes away a debt that Edit split added, so none points at the removed split', () => {
    recordSplitCard('s1', ledger());
    const splitId = String(liveSplits()[0]!.id);
    editSplit(USER, splitId, {
      ...withBen,
      people: [...withBen.people, { key: 'mei', name: 'Mei' }],
      sources: [{ transactionId: DINNER, method: 'evenly', people: ['me', 'ben', 'mei'] }],
    });
    expect(liveDebts().map((debt) => debt.counterparty_name).sort()).toEqual(['Ben', 'Mei']);
    undoSplitCard('s1', ledger());

    expect(liveSplits()).toEqual([]);
    expect(liveDebts()).toEqual([]);
    expect(tables.transactions.peek()[DINNER]).toMatchObject({ split_id: null, my_share: null });
  });

  it('Ctrl Z after Edit split takes back only the edit, Mei out and Ben kept', () => {
    recordSplitCard('s1', ledger());
    const splitId = String(liveSplits()[0]!.id);
    editSplit(USER, splitId, {
      ...withBen,
      people: [...withBen.people, { key: 'mei', name: 'Mei' }],
      sources: [{ transactionId: DINNER, method: 'evenly', people: ['me', 'ben', 'mei'] }],
    });
    undoToast();

    expect(liveDebts().map((debt) => debt.counterparty_name)).toEqual(['Ben']);
    expect(tables.transactions.peek()[DINNER]).toMatchObject({ split_id: splitId, my_share: '93.20' });
  });
});

describe("the split card's Recorded state", () => {
  it('reads Recorded from the ledger when the split page recorded the same bills, and its Undo takes that split back', () => {
    expect(recordedSplit(withBen, ledger().projection)).toBeNull();
    recordSplit(USER, { ...withBen, people: [...withBen.people, { key: 'mei', name: 'Mei' }], sources: [{ transactionId: DINNER, method: 'evenly', people: ['me', 'ben', 'mei'] }] });
    expect(recordedSplit(withBen, ledger().projection)?.definition.people.map((person) => person.name)).toEqual(['Me', 'Ben', 'Mei']);

    undoSplitCard('s1', ledger());
    expect(recordedSplit(withBen, ledger().projection)).toBeNull();
    expect(liveDebts()).toEqual([]);
  });
});
