import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { router } from 'expo-router';
import type { CurrencyCode, SplitDefinition } from '@repo/types';

import { SplitCard } from '@/components/chat/split-card';
import {
  appendMessage,
  deleteThread,
  readTodayThread,
  type ChatMessage,
} from '@/lib/ai/chat/messages';
import { todayThreadDay } from '@/lib/ai/chat/sessions';
import { financeProjection$ } from '@/lib/finance/projection';
import { sendChatMessage } from '@/lib/ai/chat/orchestrator';
import { recordSplit, undoSplit } from '@/lib/supabase/splits';

const BILL = '6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
}));
jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
}));
jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ user: { id: 'user_1' } }),
}));
jest.mock('@/lib/supabase/merchant-aliases', () => ({
  listMerchantAliases: () => [],
}));
jest.mock('@/lib/supabase/splits', () => {
  const bill = () =>
    jest.requireMock('@/lib/finance/projection').financeProjection$
      .transactionsById['6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b'];
  return {
    recordSplit: jest.fn(async () => {
      bill().splitId.set('split-1');
      return { result: { splitId: 'split-1' }, undo: () => {} };
    }),
    undoSplit: jest.fn(async () => {
      bill().splitId.set(null);
      return () => {};
    }),
  };
});
jest.mock('@/lib/toast/toast-store', () => ({
  showToast: jest.fn(),
}));
jest.mock('@/lib/ai/chat/orchestrator', () => ({
  sendChatMessage: jest.fn(async () => {}),
}));
jest.mock('@/lib/finance/projection', () => {
  const { observable } = jest.requireActual('@legendapp/state');
  const at = '2026-12-06T04:00:00.000Z';
  const bill = {
    id: '6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b',
    userId: 'user_1',
    walletId: 'w',
    amountMinor: 18640,
    currency: 'MYR',
    type: 'expense',
    analysisExcluded: false,
    debtActivityId: null,
    categoryId: 'c-food',
    transferToWalletId: null,
    linkedTransactionId: null,
    description: null,
    merchant: 'Kedai Laut',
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
    splitId: null,
    myShareMinor: null,
    metadata: {},
    createdAt: at,
    updatedAt: at,
  };
  return {
    financeProjection$: observable({
      transactionsById: { [bill.id]: bill },
      categoriesById: {
        'c-food': {
          id: 'c-food',
          name: 'Food & Dining',
          icon: null,
          color: null,
          type: 'expense',
          isActive: true,
        },
      },
    }),
  };
});

type SplitMessage = Extract<ChatMessage, { kind: 'assistant_split' }>;

const DEFINITION: SplitDefinition = {
  currency: 'MYR' as CurrencyCode,
  people: [
    { key: 'me', name: 'Me' },
    { key: 'aisyah', name: 'Aisyah' },
    { key: 'ben', name: 'Ben' },
  ],
  sources: [
    {
      transactionId: BILL,
      method: 'items',
      items: [
        {
          label: 'Prawns',
          amountMinor: 6000,
          people: ['aisyah', 'ben'],
        },
        { label: '2 beers', amountMinor: 3600, people: ['ben'] },
        {
          label: 'Shared dishes',
          amountMinor: 6640,
          people: ['me', 'aisyah', 'ben'],
        },
      ],
      extrasMinor: 2400,
    },
  ],
};

const day = todayThreadDay();

async function renderStored() {
  const stored = () =>
    readTodayThread().messages.at(-1) as SplitMessage;
  const view = await render(<SplitCard message={stored()} />);
  return () => view.rerender(<SplitCard message={stored()} />);
}

beforeEach(() => {
  jest.clearAllMocks();
  deleteThread(day);
  financeProjection$.transactionsById[BILL].splitId.set(null);
  financeProjection$.transactionsById[BILL].amountMinor.set(18640);
});
afterAll(() => deleteThread(day));

describe("Moni's split card", () => {
  it('shows the bill, each person with what they had, and records with Undo after (B2, B5)', async () => {
    appendMessage({
      id: 'split',
      role: 'assistant',
      kind: 'assistant_split',
      createdAt: new Date().toISOString(),
      definition: DEFINITION,
      state: 'draft',
    });
    const refresh = await renderStored();

    expect(screen.getByText('Kedai Laut')).toBeTruthy();
    expect(screen.getByText('RM186.40')).toBeTruthy();
    expect(
      screen.getByText('Prawns, 2 beers, Shared dishes'),
    ).toBeTruthy();
    expect(screen.getByText('your share')).toBeTruthy();
    expect(screen.getAllByText('owes you')).toHaveLength(2);
    expect(
      screen.getByText('Tax and service shared by what each had'),
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('chat.split.edit'));
    expect((router.push as jest.Mock).mock.calls[0][0]).toEqual({
      pathname: '/transaction/[id]/split',
      params: {
        id: BILL,
        draft: expect.stringMatching(/^[A-Za-z0-9_-]+$/),
      },
    });

    await fireEvent.press(screen.getByTestId('chat.split.record'));
    await waitFor(() =>
      expect(recordSplit).toHaveBeenCalledWith(DEFINITION),
    );
    await refresh();
    expect(screen.getByText('Recorded')).toBeTruthy();
    expect(
      screen.getByText(
        /^Food & Dining now counts your RM\d+\.\d\d\. Aisyah and Ben are in Debts\.$/,
      ),
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('chat.split.undo'));
    await waitFor(() =>
      expect(undoSplit).toHaveBeenCalledWith('split-1'),
    );
    await refresh();
    expect(screen.getByTestId('chat.split.record')).toBeTruthy();
  });

  it('shows Recorded once the split page recorded it after Edit, and its Undo takes that split back', async () => {
    appendMessage({
      id: 'split',
      role: 'assistant',
      kind: 'assistant_split',
      createdAt: new Date().toISOString(),
      definition: DEFINITION,
      state: 'draft',
    });
    financeProjection$.transactionsById[BILL].splitId.set(
      'split-from-page',
    );
    const refresh = await renderStored();
    expect(screen.getByText('Recorded')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('chat.split.undo'));
    await waitFor(() =>
      expect(undoSplit).toHaveBeenCalledWith('split-from-page'),
    );
    await refresh();
    expect(screen.getByTestId('chat.split.record')).toBeTruthy();
  });

  it('says the bill changed when its amount no longer fits the split, and asks Moni again', async () => {
    appendMessage({
      id: 'asked',
      role: 'user',
      kind: 'user_text',
      createdAt: new Date().toISOString(),
      content: 'Aisyah and Ben had the prawns, Ben the beers',
    });
    appendMessage({
      id: 'split',
      role: 'assistant',
      kind: 'assistant_split',
      createdAt: new Date().toISOString(),
      definition: DEFINITION,
      state: 'draft',
    });
    financeProjection$.transactionsById[BILL].amountMinor.set(20000);
    await renderStored();
    expect(
      screen.getByText("This split's bill changed"),
    ).toBeTruthy();
    expect(
      screen.queryByText("This split's bill is gone"),
    ).toBeNull();
    await fireEvent.press(screen.getByTestId('chat.split.ask-again'));
    await waitFor(() =>
      expect(sendChatMessage).toHaveBeenCalledWith({
        text: 'Aisyah and Ben had the prawns, Ben the beers',
        bills: [BILL],
      }),
    );
  });

  it('folds to one line once a follow-up replaced it (B3)', async () => {
    appendMessage({
      id: 'old',
      role: 'assistant',
      kind: 'assistant_split',
      createdAt: new Date().toISOString(),
      definition: DEFINITION,
      state: 'changed',
    });
    await renderStored();
    expect(
      screen.getByText('Earlier split, changed below'),
    ).toBeTruthy();
    expect(screen.queryByText('Kedai Laut')).toBeNull();
  });
});
