import 'react-native-gesture-handler/jestSetup';
import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import { router } from 'expo-router';

import NewDebtScreen from '@/app/debt/new';
import { SheetHost } from '@/components/ui/sheet/sheet-host';
import { financeProjection$ } from '@/lib/finance/projection';
import { emptyProjection, type FinanceProjection } from '@repo/core';
import { createDebt } from '@/lib/supabase/debts';
import { showToast } from '@/lib/toast/toast-store';
import { dismissSheet } from '@/lib/sheet/sheet-store';
import { financeWallet } from '@/lib/wallets/__tests__/balance-fixture';

jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ user: { id: 'user_1' } }),
}));
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual<object>('react-native-reanimated/mock'),
  useReducedMotion: () => false,
  useAnimatedKeyboard: () => ({
    height: { get: () => 0 },
    state: { get: () => 0 },
  }),
}));
jest.mock('@/lib/supabase/debts', () => ({
  createDebt: jest.fn(async () => ({ id: 'saved' })),
}));
jest.mock('@/lib/toast/toast-store', () => ({
  showToast: jest.fn(),
  undoWindowMs: (ms: number) => ms,
}));
jest.mock('@/lib/haptics', () => ({
  approve: jest.fn(),
  keypadTap: jest.fn(),
  scrubStep: jest.fn(),
}));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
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

const MAYBANK = '00000000-0000-4000-8000-00000000000a';
const AIMAN = '00000000-0000-4000-8000-0000000000d1';

type PastDebt = {
  id: string;
  name: string;
  direction: 'owed_to_me' | 'i_owe';
  at: string;
  /** Repaid in full, so the debt is settled. */
  settled?: boolean;
};

const AIMAN_OPEN: PastDebt = {
  id: AIMAN,
  name: 'Aiman',
  direction: 'owed_to_me',
  at: '2026-10-01T10:00:00.000Z',
};

function seed(...past: PastDebt[]) {
  const activity = (
    debt: PastDebt,
    kind: 'principal' | 'repayment',
  ) => ({
    id: `${kind}-${debt.id}`,
    userId: 'user_1',
    debtId: debt.id,
    kind,
    amountMinor: 11000,
    activityDate: debt.at,
    walletId: MAYBANK,
    cashTransactionId: null,
    note: null,
  });
  financeProjection$.set({
    ...emptyProjection(),
    walletsById: { [MAYBANK]: financeWallet({ id: MAYBANK }) },
    debtsById: Object.fromEntries(
      past.map((debt) => [
        debt.id,
        {
          id: debt.id,
          userId: 'user_1',
          counterpartyName: debt.name,
          direction: debt.direction,
          currency: 'MYR',
          dueDate: null,
          note: null,
          status: debt.settled
            ? ('settled' as const)
            : ('open' as const),
        },
      ]),
    ),
    debtActivitiesById: Object.fromEntries(
      past.flatMap((debt) =>
        (debt.settled
          ? (['principal', 'repayment'] as const)
          : (['principal'] as const)
        ).map((kind) => [`${kind}-${debt.id}`, activity(debt, kind)]),
      ),
    ),
  } as FinanceProjection);
}

const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const keys = async (...digits: string[]) => {
  for (const digit of digits) await press(`debts.key.${digit}`);
};

async function record() {
  await act(async () => {
    await press('debts.submit');
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  seed();
});

afterEach(async () => await act(() => dismissSheet()));

const withSheets = () =>
  render(
    <>
      <NewDebtScreen />
      <SheetHost />
    </>,
  );

const sheetRows = () =>
  screen
    .getAllByTestId(/^sheet\.option\./)
    .map((row) => row.props.accessibilityLabel as string);

describe('Record a debt', () => {
  it('records from a name and keys on the one page', async () => {
    await render(<NewDebtScreen />);
    expect(screen.getByText('Add who and an amount')).toBeTruthy();
    expect(screen.queryByText('How much?')).toBeNull();

    await fireEvent.changeText(
      screen.getByTestId('debts.new.person'),
      ' Hana ',
    );
    expect(screen.getByText('Add an amount')).toBeTruthy();

    await keys('5', '0');
    expect(screen.getByText('RM50')).toBeTruthy();

    await fireEvent.changeText(
      screen.getByTestId('debts.new.note'),
      ' Lunch ',
    );
    expect(screen.getByText('Record')).toBeTruthy();
    await record();

    expect(jest.mocked(createDebt).mock.calls).toEqual([
      [
        {
          counterpartyName: 'Hana',
          direction: 'owed_to_me',
          amountMinor: 5000,
          walletId: null,
          currency: 'MYR',
          dueDate: null,
          note: 'Lunch',
        },
      ],
    ]);
    expect(jest.mocked(showToast).mock.calls).toEqual([
      [{ text: 'Saved. Hana owes you RM50.00' }],
    ]);
    expect(jest.mocked(router.back).mock.calls).toHaveLength(1);
    expect(jest.mocked(router.push).mock.calls).toEqual([]);
  });

  it('keeps the name in its field, and the button a fixed Record on both sides', async () => {
    await render(<NewDebtScreen />);
    await fireEvent.changeText(
      screen.getByTestId('debts.new.person'),
      'Hana',
    );
    await keys('5');

    expect(screen.getByText('They owe me')).toBeTruthy();
    expect(screen.getByText('I owe them')).toBeTruthy();
    expect(screen.getByText('Not used')).toBeTruthy();
    expect(screen.getByText('Record')).toBeTruthy();
    expect(screen.queryByTestId('debts.sentence')).toBeNull();
    expect(screen.queryAllByText(/Hana/).map((node) => node.props.children)).toEqual(['Hana']);

    await press('debts.direction.i-owe');
    expect(screen.getByText('They owe me')).toBeTruthy();
    expect(screen.getByText('I owe them')).toBeTruthy();
    expect(screen.getByText('Not used')).toBeTruthy();
    expect(screen.getByText('Record')).toBeTruthy();
    expect(screen.queryAllByText(/Hana/).map((node) => node.props.children)).toEqual(['Hana']);
  });

  it('does nothing until who and an amount are both there', async () => {
    await render(<NewDebtScreen />);
    await keys('5');
    expect(screen.getByText('Add who and an amount')).toBeTruthy();
    await record();
    expect(jest.mocked(createDebt).mock.calls).toEqual([]);
  });

  it('hides the people button when nobody is on that side', async () => {
    seed(AIMAN_OPEN);
    await render(<NewDebtScreen />);
    expect(screen.getByTestId('debts.new.people')).toBeTruthy();

    await press('debts.direction.i-owe');
    expect(screen.queryByTestId('debts.new.people')).toBeNull();
  });

  it('lists past people for the selected side, newest first, settled too, each name once', async () => {
    seed(
      {
        id: 'd1',
        name: 'Bala',
        direction: 'owed_to_me',
        at: '2026-08-01T10:00:00.000Z',
      },
      {
        id: 'd2',
        name: 'Hana',
        direction: 'owed_to_me',
        at: '2026-10-05T10:00:00.000Z',
        settled: true,
      },
      {
        id: 'd3',
        name: 'HANA ',
        direction: 'owed_to_me',
        at: '2026-07-01T10:00:00.000Z',
      },
      {
        id: 'd4',
        name: 'Mei',
        direction: 'i_owe',
        at: '2026-10-20T10:00:00.000Z',
      },
      {
        id: 'd5',
        name: 'Bala',
        direction: 'i_owe',
        at: '2026-06-01T10:00:00.000Z',
      },
      AIMAN_OPEN,
    );
    await withSheets();

    await act(async () => press('debts.new.people'));
    expect(screen.getByText('People who owed you')).toBeTruthy();
    expect(sheetRows()).toEqual(['Hana', 'Aiman', 'Bala']);
    await act(async () => dismissSheet());

    await press('debts.direction.i-owe');
    await act(async () => press('debts.new.people'));
    expect(screen.getByText('People you owed')).toBeTruthy();
    expect(sheetRows()).toEqual(['Mei', 'Bala']);
  });

  it('picking a past person fills the field, and records a debt of its own beside their open one', async () => {
    seed(AIMAN_OPEN);
    await withSheets();
    expect(
      screen.getByLabelText('Choose from people who owed you'),
    ).toBeTruthy();

    await act(async () => press('debts.new.people'));
    await act(async () => press('sheet.option.aiman'));

    expect(screen.getByTestId('debts.new.person').props.value).toBe(
      'Aiman',
    );
    expect(screen.queryByText(/already owes you/)).toBeNull();

    await keys('2', '5');
    await record();

    expect(jest.mocked(createDebt).mock.calls).toEqual([
      [
        {
          counterpartyName: 'Aiman',
          direction: 'owed_to_me',
          amountMinor: 2500,
          walletId: null,
          currency: 'MYR',
          dueDate: null,
          note: null,
        },
      ],
    ]);
    expect(jest.mocked(showToast).mock.calls).toEqual([
      [{ text: 'Saved. Aiman owes you RM25.00' }],
    ]);
  });

  it('marks the typed person in the drawer, whatever the case', async () => {
    seed(AIMAN_OPEN);
    await withSheets();
    await fireEvent.changeText(
      screen.getByTestId('debts.new.person'),
      'aiman',
    );

    await act(async () => press('debts.new.people'));
    expect(
      screen.getByTestId('sheet.option.aiman').props
        .accessibilityState,
    ).toMatchObject({ selected: true });
  });

  it('records with no wallet when the main currency has none', async () => {
    financeProjection$.set(emptyProjection());
    await render(<NewDebtScreen />);
    await fireEvent.changeText(
      screen.getByTestId('debts.new.person'),
      'Hana',
    );
    await keys('5');
    expect(screen.getByText('Not used')).toBeTruthy();
    await record();
    expect(jest.mocked(createDebt).mock.calls[0]?.[0]).toMatchObject({
      walletId: null,
      currency: 'MYR',
    });
  });
});
