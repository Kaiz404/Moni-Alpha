import 'react-native-gesture-handler/jestSetup';
import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import { router } from 'expo-router';
import { BackHandler } from 'react-native';

import SplitScreen from '@/app/transaction/[id]/split';
import { financeProjection$ } from '@/lib/finance/projection';
import { editSplit, recordSplit } from '@/lib/supabase/splits';
import {
  emptyProjection,
  type FinanceProjection,
  type FinanceTransaction,
} from '@repo/core';
import type { ReceiptDetails } from '@repo/types';

const DINNER = '00000000-0000-4000-8000-000000000001';
const PETROL = '00000000-0000-4000-8000-000000000002';
let mockParams: Record<string, string> = { id: DINNER };

jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ user: { id: 'kai' } }),
}));
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual<object>('react-native-reanimated/mock'),
  useReducedMotion: () => false,
  useAnimatedKeyboard: () => ({
    height: { get: () => 0 },
    state: { get: () => 0 },
  }),
}));
jest.mock('@/lib/supabase/splits', () => ({
  recordSplit: jest.fn(async () => ({
    result: { splitId: 's1' },
    undo: () => {},
  })),
  editSplit: jest.fn(async () => ({
    result: { splitId: 's1' },
    undo: () => {},
  })),
}));
jest.mock('@/lib/toast/toast-store', () => ({
  showToast: jest.fn(),
  holdToastFloor: () => () => {},
}));
jest.mock('@/lib/haptics', () => ({
  approve: jest.fn(),
  scrubStep: jest.fn(),
  glidePickUp: jest.fn(),
  glideSnap: jest.fn(),
}));
jest.mock('moni-document-scanner', () => ({
  scanDocument: () => new Promise(() => {}),
}));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (effect: () => void | (() => void)) =>
    jest
      .requireActual<typeof import('react')>('react')
      .useEffect(effect, [effect]),
  usePreventRemove: () => () => {},
}));
jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
  withUniwind: <T,>(component: T) => component,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/store', () => {
  const { observable } = jest.requireActual('@legendapp/state');
  return {
    wallets$: observable({}),
    transactions$: observable({}),
    categories$: observable({}),
    categoryPrefs$: observable({}),
    categoryBudgets$: observable({}),
    debts$: observable({}),
    debtActivities$: observable({}),
    splits$: observable({}),
    proposedTransactions$: observable({}),
    autoAddRules$: observable({}),
    merchantAliases$: observable({}),
    profilePreferences$: observable({ currency: 'MYR' }),
    recurringOverrides$: observable({}),
  };
});

const receipt: ReceiptDetails = {
  lines: [
    { name: 'Chilli crab', quantity: null, amountMinor: 7800 },
    { name: 'Tiger', quantity: 2, amountMinor: 2800 },
  ],
  totalMinor: 12000,
  subtotalMinor: 10600,
  taxMinor: 1400,
  serviceChargeMinor: null,
  discountMinor: null,
  linesMatchTotal: true,
};

function bill(
  id: string,
  merchant: string,
  amountMinor: number,
  metadata: Record<string, unknown> = {},
): FinanceTransaction {
  return {
    id,
    userId: 'kai',
    walletId: 'maybank',
    amountMinor,
    currency: 'MYR',
    type: 'expense',
    analysisExcluded: false,
    balanceCorrection: false,
    debtActivityId: null,
    categoryId: null,
    transferToWalletId: null,
    linkedTransactionId: null,
    description: null,
    merchant,
    notes: null,
    transactionDate: new Date(2026, 11, 5, 20, 40).toISOString(),
    splitId: null,
    myShareMinor: null,
    metadata,
  } as unknown as FinanceTransaction;
}

function seed(...transactions: FinanceTransaction[]) {
  financeProjection$.set({
    ...emptyProjection(),
    transactionsById: Object.fromEntries(
      transactions.map((each) => [each.id, each]),
    ),
  } as FinanceProjection);
}

const press = (id: string) => fireEvent.press(screen.getByTestId(id));

let backHandlers: (() => boolean | null | undefined)[] = [];
beforeEach(() => {
  backHandlers = [];
  jest
    .spyOn(BackHandler, 'addEventListener')
    .mockImplementation((_, handler) => {
      backHandlers.push(handler);
      return {
        remove: () =>
          void backHandlers.splice(backHandlers.indexOf(handler), 1),
      };
    });
});
/** Android back: the newest handler first, as React Native runs them; true when one took it. */
async function androidBack(): Promise<boolean> {
  let taken = false;
  await act(() => {
    taken = [...backHandlers]
      .reverse()
      .some((handler) => handler() === true);
  });
  return taken;
}

async function addPeople(...names: string[]) {
  await press('txn.split.add-people');
  for (const name of names) {
    await fireEvent.changeText(
      screen.getByTestId('txn.split.who.name'),
      name,
    );
    await fireEvent(
      screen.getByTestId('txn.split.who.name'),
      'submitEditing',
    );
  }
  await act(async () => press('txn.split.who.done'));
}

afterEach(() => {
  jest.clearAllMocks();
  mockParams = { id: DINNER };
});

describe('Split page', () => {
  it('splits evenly once someone else is in, and records the split', async () => {
    seed(bill(DINNER, 'Kedai Laut', 12000));
    await render(<SplitScreen />);
    expect(screen.getByTestId('txn.split.record')).toHaveProp(
      'accessibilityState',
      expect.objectContaining({ disabled: true }),
    );
    await addPeople('Aisyah', 'Ben');
    expect(
      screen.getByTestId('txn.split.your-share'),
    ).toHaveTextContent('RM40.00');
    await act(async () => press('txn.split.record'));
    expect(recordSplit).toHaveBeenCalledWith({
      currency: 'MYR',
      people: [
        { key: 'me', name: 'Me' },
        { key: 'aisyah', name: 'Aisyah' },
        { key: 'ben', name: 'Ben' },
      ],
      sources: [
        {
          transactionId: DINNER,
          method: 'evenly',
          people: ['me', 'aisyah', 'ben'],
        },
      ],
    });
    expect(router.back).toHaveBeenCalled();
  });

  it('keeps Record off until the amounts cover the bill', async () => {
    seed(bill(DINNER, 'Kedai Laut', 12000));
    await render(<SplitScreen />);
    await addPeople('Ben');
    await press('txn.split-method.amounts');
    await fireEvent.changeText(
      screen.getByTestId('txn.split.amount.me'),
      '50',
    );
    await fireEvent.changeText(
      screen.getByTestId('txn.split.amount.ben'),
      '60',
    );
    expect(screen.getByTestId('txn.split.left')).toHaveTextContent(
      'RM10.00',
    );
    expect(screen.getByTestId('txn.split.record')).toHaveProp(
      'accessibilityState',
      expect.objectContaining({ disabled: true }),
    );
    await fireEvent.changeText(
      screen.getByTestId('txn.split.amount.ben'),
      '70',
    );
    expect(screen.getByTestId('txn.split.left')).toHaveTextContent(
      'RM0.00',
    );
    expect(
      screen.getByTestId('txn.split.your-share'),
    ).toHaveTextContent('RM50.00');
    expect(screen.getByTestId('txn.split.record')).toHaveProp(
      'accessibilityState',
      expect.objectContaining({ disabled: false }),
    );
  });

  it("splits by the receipt's items, with a face tapped first as that person's turn", async () => {
    seed(bill(DINNER, 'Kedai Laut', 12000, { receipt }));
    await render(<SplitScreen />);
    await addPeople('Ben');
    await press('txn.split-method.items');
    expect(
      screen.getByText('Tax and service, by what each had'),
    ).toBeTruthy();
    await press('txn.split.face.ben');
    expect(screen.getByText("Ben's turn")).toBeTruthy();
    await press('txn.split.item.1');
    await press('txn.split.turn-done');
    // Crab shared, Tiger Ben's, and RM14.00 tax by what each had.
    expect(
      screen.getByTestId('txn.split.your-share'),
    ).toHaveTextContent('RM44.16');
  });

  it('treats a stored receipt with no lines as no receipt, and settles', async () => {
    seed(
      bill(DINNER, 'Kedai Laut', 12000, {
        receipt: { ...receipt, lines: [] },
      }),
    );
    await render(<SplitScreen />);
    await press('txn.split-method.items');
    expect(screen.getByTestId('txn.split.snap')).toHaveTextContent(
      'Snap the receipt',
    );
  });

  it("keeps the item sheet's ticks while the page behind it redraws", async () => {
    seed(bill(DINNER, 'Kedai Laut', 12000, { receipt }));
    await render(<SplitScreen />);
    await addPeople('Ben');
    await press('txn.split-method.items');
    await press('txn.split.item.1');
    await press('txn.split.item.face.me');
    const meTicked = () =>
      screen.getByTestId('txn.split.item.face.me').props
        .accessibilityState.checked;
    expect(meTicked()).toBe(false);
    await act(() =>
      financeProjection$.transactionsById[DINNER].notes.set(
        'Dinner with Ben',
      ),
    );
    expect(meTicked()).toBe(false);
  });

  it('offers the camera and photos for Items on a bill with no receipt', async () => {
    seed(bill(DINNER, 'Kedai Laut', 12000));
    await render(<SplitScreen />);
    await press('txn.split-method.items');
    expect(screen.getByTestId('txn.split.snap')).toHaveTextContent(
      'Snap the receipt',
    );
    expect(screen.getByTestId('txn.split.photos')).toHaveTextContent(
      'Choose from your photos',
    );
  });

  it('lists several bills with their own way and totals per person, and opens one', async () => {
    mockParams = { id: DINNER, bills: `${DINNER},${PETROL}` };
    seed(
      bill(DINNER, 'Airbnb Georgetown', 48000),
      bill(PETROL, 'Petron', 9640),
    );
    await render(<SplitScreen />);
    expect(screen.getByText('2 BILLS')).toBeTruthy();
    await addPeople('Ben');
    expect(screen.getAllByText('Evenly, Me and Ben')).toHaveLength(2);
    expect(
      screen.getByTestId('txn.split.total.ben'),
    ).toHaveTextContent(/RM288\.20/);
    await press(`txn.split.bill.${PETROL}`);
    await press('txn.split.evenly.ben');
    await press('txn.back');
    expect(screen.getByText('Evenly, 1 person')).toBeTruthy();
    expect(
      screen.getByTestId('txn.split.total.ben'),
    ).toHaveTextContent(/RM240\.00/);
  });

  it("ends a person's turn, then leaves, on Android back", async () => {
    seed(bill(DINNER, 'Kedai Laut', 12000, { receipt }));
    await render(<SplitScreen />);
    await addPeople('Ben');
    await press('txn.split-method.items');
    await press('txn.split.face.ben');
    expect(screen.getByText("Ben's turn")).toBeTruthy();
    expect(await androidBack()).toBe(true);
    expect(screen.queryByText("Ben's turn")).toBeNull();
    expect(screen.getByTestId('txn.split.your-share')).toBeTruthy();
    expect(await androidBack()).toBe(false);
  });

  it('goes from an open bill back to the list of bills on Android back', async () => {
    mockParams = { id: DINNER, bills: `${DINNER},${PETROL}` };
    seed(
      bill(DINNER, 'Airbnb Georgetown', 48000),
      bill(PETROL, 'Petron', 9640),
    );
    await render(<SplitScreen />);
    await press(`txn.split.bill.${PETROL}`);
    expect(screen.queryByText('2 BILLS')).toBeNull();
    expect(await androidBack()).toBe(true);
    expect(screen.getByText('2 BILLS')).toBeTruthy();
    expect(await androidBack()).toBe(false);
  });

  it('edits the split a bill is already in', async () => {
    seed({
      ...bill(DINNER, 'Kedai Laut', 12000),
      splitId: 's1',
    } as FinanceTransaction);
    financeProjection$.splitsById.set({
      s1: {
        id: 's1',
        userId: 'kai',
        currency: 'MYR',
        definition: {
          currency: 'MYR',
          people: [
            { key: 'me', name: 'Me' },
            { key: 'ben', name: 'Ben' },
          ],
          sources: [
            {
              transactionId: DINNER,
              method: 'evenly',
              people: ['me', 'ben'],
            },
          ],
        },
        createdAt: '',
        updatedAt: '',
      },
    } as never);
    await render(<SplitScreen />);
    expect(
      screen.getByTestId('txn.split.your-share'),
    ).toHaveTextContent('RM60.00');
    await act(async () => press('txn.split.record'));
    expect(editSplit).toHaveBeenCalledWith(
      's1',
      expect.objectContaining({
        sources: [
          {
            transactionId: DINNER,
            method: 'evenly',
            people: ['me', 'ben'],
          },
        ],
      }),
    );
  });
});
