import { applyChange, createCalendar, projectFinance, turnOnFor, UNASKED, type RawTable } from '@repo/core';
import type { ChatStepRequest, ChatStepResult, CurrencyCode, SplitDefinition } from '@repo/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatMessage } from '@/lib/chat-thread';
import type { Ledger } from '@/lib/ledger/use-ledger';

const steps: ChatStepResult[] = [];
const sent: ChatStepRequest[] = [];
const seen: (readonly string[] | undefined)[] = [];

vi.mock('@/lib/moni-store', () => ({ moniStore: () => ({ profilePreferences$: { peek: () => null } }) }));
vi.mock('@/lib/ledger/commit', () => ({ commit: vi.fn(), planContext: vi.fn() }));
vi.mock('@/lib/ai', () => ({
  currentAiConsent: async () => applyChange(UNASKED, turnOnFor(UNASKED, 'chat'), '2026-12-06T00:00:00.000Z'),
  changeAiConsent: vi.fn(),
  webAiClient: () => ({
    chatStep: async (request: ChatStepRequest) => {
      sent.push(request);
      const { getShell } = await import('@/components/shell/shell-store');
      const thinking = getShell().chat.at(-1);
      seen.push(thinking?.kind === 'thinking' ? thinking.steps : undefined);
      return steps.shift() ?? { status: 'unavailable', reason: 'no more steps' };
    },
  }),
}));
const recordSplit = vi.fn();
vi.mock('@/lib/ledger/splits', () => ({ recordSplit: (...args: unknown[]) => recordSplit(...args) }));

const { ask, askMoniAbout, recordSplitCard } = await import('../ask');
const { getShell, setShell } = await import('@/components/shell/shell-store');

const USER = 'kai';
const DINNER = '00000000-0000-4000-8000-000000000001';
const NOW = new Date('2026-12-06T12:00:00+08:00');

function ledger(): Ledger {
  const calendar = createCalendar('Asia/Kuala_Lumpur');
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
        category_id: 'food',
        receipt_image_url: 'kai/r1.jpg',
        transaction_date: '2026-12-05T12:00:00.000Z',
        deleted: false,
      },
    } as RawTable,
    categories: { food: { id: 'food', user_id: null, name: 'Food', type: 'expense', icon: 'food', color: 'coral', is_active: true, deleted: false } } as RawTable,
    categoryPrefs: {},
    budgets: {},
    debts: {},
    debtActivities: {},
    proposals: {},
    splits: {},
  });
  const transactions = Object.values(projection.transactionsById);
  return {
    loaded: true,
    mounted: true,
    userId: USER,
    currency: 'MYR' as CurrencyCode,
    now: NOW,
    calendar,
    projection,
    transactions,
    aliases: [],
    walletNames: { maybank: 'Maybank' },
    waiting: [],
    moneyRows: {
      userId: USER,
      transactions,
      categoriesById: projection.categoriesById,
      budgetsById: projection.budgetsById,
      monthlyBudget: null,
      overrides: [],
      debts: [],
    },
  } as unknown as Ledger;
}

const from = () => ({ ledger: ledger(), query: null, ticked: [], viewCategoryId: null, openRowId: null });
const answer = (reply: string): ChatStepResult => ({ status: 'ok', kind: 'answer', reply, modelId: 'm' });
const tools = (...calls: [string, unknown][]): ChatStepResult => ({
  status: 'ok',
  kind: 'tools',
  calls: calls.map(([name, args], n) => ({ id: `c${n}`, name, arguments: JSON.stringify(args) })),
  modelId: 'm',
});
const moni = () => getShell().chat.filter((message): message is Extract<ChatMessage, { role: 'moni' }> => message.role === 'moni');

beforeEach(() => {
  steps.length = 0;
  sent.length = 0;
  seen.length = 0;
  recordSplit.mockReset();
  setShell({ chat: [], chatBills: [], chatDraft: '', chatFocus: false });
});

describe('a question with the agent on', () => {
  it('shows the reply when Moni answers first, in one step', async () => {
    steps.push(answer('Hi Kai. Ask me about your spending.'));
    await ask('am I doing ok?', from());
    expect(sent.map((request) => [request.message, request.turns.length])).toEqual([['am I doing ok?', 0]]);
    expect(moni().map((message) => [message.kind, message.kind === 'text' && message.text])).toEqual([
      ['text', 'Hi Kai. Ask me about your spending.'],
    ]);
  });

  it("runs a tools round, showing each tool's line while it waits", async () => {
    steps.push(tools(['get_context', {}], ['search_transactions', { text: 'Kedai' }]), answer('You spent RM186.40 at Kedai Laut.'));
    await ask('what did I spend at Kedai Laut?', from());
    expect(seen).toEqual([undefined, ['Getting your accounts', 'Looking through your transactions']]);
    expect(sent[1]!.turns.map((turn) => (turn.role === 'tool' ? turn.name : 'calls'))).toEqual(['calls', 'get_context', 'search_transactions']);
    expect(moni().map((message) => message.kind === 'text' && message.text)).toEqual(['You spent RM186.40 at Kedai Laut.']);
  });
});

describe('splitting attached bills', () => {
  const definition: SplitDefinition = {
    currency: 'MYR',
    people: [
      { key: 'me', name: 'Me' },
      { key: 'ben', name: 'Ben' },
    ],
    sources: [{ transactionId: DINNER, method: 'evenly', people: ['me', 'ben'] }],
  };

  it('sends the chips as a Bills line, drafts the split, records it and undoes it', async () => {
    askMoniAbout([DINNER]);
    expect([getShell().chatBills, getShell().chatFocus]).toEqual([[DINNER], true]);
    steps.push(tools(['draft_split', { ids: [DINNER], people: ['Ben'] }]), answer('Ben owes you RM93.20.'));
    await ask('split it with Ben', from());

    expect(sent[0]!.message).toBe(`split it with Ben\n\nBills: Kedai Laut RM186.40 with receipt (id ${DINNER})`);
    expect(getShell().chatBills).toEqual([]);
    const [card] = moni();
    expect(card).toMatchObject({ kind: 'split', reply: 'Ben owes you RM93.20.', definition, previous: null, state: { phase: 'open' } });

    let undone: (() => void) | undefined;
    recordSplit.mockImplementation((_user: string, _definition: SplitDefinition, onUndone: () => void) => {
      undone = onUndone;
      return { result: null, undo: onUndone };
    });
    recordSplitCard(card!.id, ledger());
    expect(recordSplit.mock.calls[0]!.slice(0, 2)).toEqual([USER, definition]);
    expect(moni()[0]).toMatchObject({ state: { phase: 'done', line: 'Food now counts your RM93.20. Ben is in Debts.' } });

    undone!();
    expect(moni()[0]).toMatchObject({ state: { phase: 'open' } });
  });

  it("points at the open row's bill, so a split of it is never taken for a new spend", async () => {
    steps.push(tools(['draft_split', { ids: [DINNER], people: ['Ben'] }]), answer('Ben owes you RM93.20.'));
    await ask('split it with Ben', { ...from(), openRowId: DINNER });
    expect(sent[0]!.message).toBe(`split it with Ben\n\nBills: Kedai Laut RM186.40 with receipt (id ${DINNER})`);
    expect(moni().map((message) => message.kind)).toEqual(['split']);
  });

  it('sends a follow-up with the open split, and folds the old card when Moni redrafts it', async () => {
    askMoniAbout([DINNER]);
    steps.push(tools(['draft_split', { ids: [DINNER], people: ['Ben'] }]), answer('Ben owes you RM93.20.'));
    await ask('split it with Ben', from());
    steps.push(
      tools(['draft_split', { ids: [DINNER], people: ['Ben'], shares: [{ id: DINNER, method: 'amounts', amounts: [{ person: 'me', amount: 86.4 }, { person: 'Ben', amount: 100 }] }] }]),
      answer('Ben is RM6.80 more.'),
    );
    await ask('Ben owes 100', from());

    expect(sent.at(-2)!.message).toBe(
      `Ben owes 100\n\nBills: Kedai Laut RM186.40 with receipt (id ${DINNER})\n\nSplit so far: Me, Ben. Kedai Laut evenly by everyone`,
    );
    const [old, next] = moni();
    expect(old).toMatchObject({ kind: 'split', state: { phase: 'replaced' } });
    expect(next).toMatchObject({ kind: 'split', previous: definition, state: { phase: 'open' } });
  });
});
