import 'react-native-gesture-handler/jestSetup';
import type { Observable } from '@legendapp/state';
import type { CurrencyCode, MinorAmount } from '@repo/types';
import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import type React from 'react';
import { Dimensions, StyleSheet, Text } from 'react-native';
import { State, type PanGesture } from 'react-native-gesture-handler';
import {
  fireGestureHandler,
  getByGestureTestId,
} from 'react-native-gesture-handler/jest-utils';

import ReviewScreen from '@/app/review';
import {
  toFinanceTransaction,
  emptyProjection,
  buildMoneyMonth,
} from '@repo/core';
import { financeProjection$ } from '@/lib/finance/projection';
import { celebrate } from '@/lib/haptics';
import { playCue } from '@/lib/sounds';
import { router } from 'expo-router';

import { settleNewCategory } from '@/lib/categories/new-category';
import { dismissSheet, getOpenSheet } from '@/lib/sheet/sheet-store';
import {
  dismissToast,
  undoToast,
  useToast,
} from '@/lib/toast/toast-store';
import { financeWallet } from '@/lib/wallets/__tests__/balance-fixture';
import { deviceCalendar } from '@/lib/dates/device-calendar';
import {
  clearProposalLocationSnapshot,
  saveProposalLocationSnapshot,
} from '@/lib/ai/proposal-location-cache';

let mockNextId = 0;
let mockParams: { id?: string } = {};
jest.mock('expo-crypto', () => ({
  randomUUID: () =>
    `00000000-0000-4000-8000-${String(++mockNextId).padStart(12, '0')}`,
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() },
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => {},
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
  withUniwind: <T,>(component: T) => component,
}));
jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));
jest.mock('@/lib/supabase/client', () => ({
  getUserId: async () => 'user-1',
}));
jest.mock('@/lib/supabase/profile', () => ({
  ensureFinanceTimezone: async () => 'Asia/Kuala_Lumpur',
}));
jest.mock('@/lib/notifications/capture-status', () => ({
  markCaptureStatus: jest.fn(),
}));
jest.mock('expo-location', () => ({
  reverseGeocodeAsync: jest.fn(async () => []),
}));
const mockInstalledApps = new Map<
  string,
  { label: string; iconUri?: string }
>();
const mockGetInstalledAppInfo = jest.fn(
  async (_packageName: string) => null as { iconUri: string } | null,
);
jest.mock('@/lib/notifications/app-icon-cache', () => ({
  getCachedAppIcon: (packageName: string) =>
    mockInstalledApps.get(packageName)?.iconUri ?? null,
}));
jest.mock('@/lib/notifications/installed-apps', () => ({
  getCachedInstalledAppsMap: () => mockInstalledApps,
  getInstalledAppInfo: (packageName: string) =>
    mockGetInstalledAppInfo(packageName),
}));
jest.mock('@/lib/haptics', () => ({
  approve: jest.fn(),
  notMine: jest.fn(),
  thresholdOn: jest.fn(),
  thresholdOff: jest.fn(),
  toggleOn: jest.fn(),
  toggleOff: jest.fn(),
  celebrate: jest.fn(),
}));
jest.mock('@/lib/sounds', () => ({ playCue: jest.fn() }));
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

const mockCardMounts = new Map<string, number>();
jest.mock('@/components/review/review-card', () => {
  const actual = jest.requireActual(
    '@/components/review/review-card',
  );
  const { createElement, useEffect } = jest.requireActual('react');
  return {
    ...actual,
    ReviewCard: (props: { model: { proposal: { id: string } } }) => {
      const { id } = props.model.proposal;
      useEffect(() => {
        mockCardMounts.set(id, (mockCardMounts.get(id) ?? 0) + 1);
      }, [id]);
      return createElement(actual.ReviewCard, props);
    },
  };
});

type Rows = Observable<Record<string, Record<string, unknown>>>;
const store = jest.requireMock('@/lib/store') as Record<
  | 'wallets$'
  | 'transactions$'
  | 'proposedTransactions$'
  | 'categories$',
  Rows
>;

const MAYBANK = '00000000-0000-4000-8000-00000000000a';
const FOOD = '00000000-0000-4000-8000-0000000000f0';
const SALARY = '00000000-0000-4000-8000-0000000000f1';

/** The nth capture after a default seed, dealt in that order: the deck runs oldest first. */
const AFTER = (n: number) =>
  new Date(Date.now() + n * 60_000).toISOString();

function seed(id: string, over: Record<string, unknown> = {}) {
  store.proposedTransactions$[id].set({
    id,
    user_id: 'user-1',
    source_type: 'notification',
    source_app: 'com.maybank2u.life',
    notification_body:
      "MAYBANK: You've spent RM12.00 at GRAB on 14/10 12:41.",
    ai_reasoning: 'You filed GRAB under Food & Dining 14 times.',
    amount: '12.00',
    currency: 'MYR',
    type: 'expense',
    merchant: 'GRAB',
    wallet_id: MAYBANK,
    category_id: FOOD,
    status: 'pending',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    deleted: false,
    ...over,
  });
}

/** Tests have no layout pass; give the deck the 390-wide phone's card area. */
async function show(ui: React.ReactElement) {
  await render(ui);
  await act(async () => {});
  const deck = screen.queryByTestId('review.deck');
  if (deck) {
    await fireEvent(deck, 'layout', {
      nativeEvent: { layout: { width: 390, height: 640 } },
    });
  }
}

/** The way a screen reader decides: the card's own accessibility actions. */
async function decide(actionName: 'approve' | 'notMine') {
  await act(async () =>
    fireEvent(
      screen.getByTestId('review.summary'),
      'accessibilityAction',
      {
        nativeEvent: { actionName },
      },
    ),
  );
}

const ledger = () =>
  Object.values(store.transactions$.peek()).filter(
    (row) => row.deleted === false,
  );

beforeEach(() => {
  mockInstalledApps.clear();
  mockInstalledApps.set('com.maybank2u.life', { label: 'Maybank' });
  mockGetInstalledAppInfo.mockClear();
  mockGetInstalledAppInfo.mockResolvedValue(null);
  // The test window reports a font scale of 2; these tests read the card at the default size.
  jest
    .spyOn(Dimensions, 'get')
    .mockReturnValue({
      width: 750,
      height: 1334,
      scale: 2,
      fontScale: 1,
    });
  mockParams = {};
  store.proposedTransactions$.set({});
  store.transactions$.set({});
  store.autoAddRules$.set({});
  store.wallets$.set({
    [MAYBANK]: { id: MAYBANK, currency: 'MYR', deleted: false },
  });
  store.categories$.set({
    [FOOD]: {
      id: FOOD,
      user_id: 'user-1',
      name: 'Food & Dining',
      type: 'expense',
      icon: 'silverware-fork-knife',
      color: '#F1A399',
      is_active: true,
      display_order: 0,
      deleted: false,
    },
  });
  financeProjection$.set({
    ...emptyProjection(),
    walletsById: {
      [MAYBANK]: financeWallet({
        id: MAYBANK,
        userId: 'user-1',
        name: 'Maybank',
      }),
    },
  });
});

afterEach(async () => {
  await act(() => dismissToast());
});

describe('Review deck', () => {
  async function pickType(type: 'expense' | 'income' | 'transfer') {
    await fireEvent.press(screen.getByTestId('review.type'));
    const sheet = getOpenSheet();
    if (sheet?.kind !== 'transactionType')
      throw new Error('the Type row opens the Type sheet');
    await act(async () => sheet.settle(type));
  }

  it('corrects a capture to income: the sign, the category and the rule checkbox follow', async () => {
    seed('p1');
    store.categories$[SALARY].set({
      id: SALARY,
      user_id: 'user-1',
      name: 'Salary',
      type: 'income',
      icon: 'cash',
      color: '#A9DDB5',
      is_active: true,
      display_order: 1,
      deleted: false,
    });
    await show(<ReviewScreen />);
    expect(screen.getByText('Expense')).toBeTruthy();
    expect(screen.getByText('−RM12.00')).toBeTruthy();
    expect(screen.getByText('Food & Dining')).toBeTruthy();

    await pickType('income');

    expect(screen.getByText('Income')).toBeTruthy();
    expect(screen.getByText('+RM12.00')).toBeTruthy();
    expect(screen.getByText('Pick a category')).toBeTruthy();
    expect(screen.queryByTestId('review.similar')).toBeNull();

    await fireEvent.press(screen.getByTestId('review.category'));
    const sheet = getOpenSheet();
    if (sheet?.kind !== 'category')
      throw new Error('the Category row opens the category sheet');
    expect(sheet.request.categories.map((c) => c.name)).toEqual([
      'Salary',
    ]);
    await act(async () => sheet.settle(SALARY));

    await decide('approve');

    expect(ledger()).toEqual([
      expect.objectContaining({
        type: 'income',
        category_id: SALARY,
        merchant: 'GRAB',
      }),
    ]);
  });

  it('makes a new category from the category sheet and files the same card under it', async () => {
    seed('p1');
    await show(<ReviewScreen />);

    await fireEvent.press(screen.getByTestId('review.category'));
    const sheet = getOpenSheet();
    if (sheet?.kind !== 'category')
      throw new Error('the Category row opens the category sheet');
    const onCreate = sheet.request.onCreate;
    if (!onCreate) throw new Error('the sheet offers New category');
    await act(() => dismissSheet());
    await act(() => onCreate());

    expect(jest.mocked(router.push)).toHaveBeenLastCalledWith({
      pathname: '/categories/form',
      params: { type: 'expense' },
    });
    store.categories$['cat-hawker'].set({
      id: 'cat-hawker',
      user_id: 'user-1',
      name: 'Hawker',
      type: 'expense',
      icon: 'silverware-fork-knife',
      color: '#F1A399',
      is_active: true,
      display_order: 2,
      deleted: false,
    });
    await act(async () => settleNewCategory('cat-hawker'));

    expect(screen.getByText('Hawker')).toBeTruthy();
    await decide('approve');
    expect(ledger()).toEqual([
      expect.objectContaining({
        category_id: 'cat-hawker',
        merchant: 'GRAB',
      }),
    ]);
  });

  it('corrects a capture to a transfer: destination replaces merchant and category', async () => {
    seed('p1');
    await show(<ReviewScreen />);

    await pickType('transfer');

    expect(screen.getByText('Transfer')).toBeTruthy();
    expect(screen.getByText('RM12.00')).toBeTruthy();
    expect(screen.queryByTestId('review.merchant.edit')).toBeNull();
    expect(screen.queryByTestId('review.category')).toBeNull();
    expect(screen.getByTestId('review.destination')).toBeTruthy();

    await decide('approve');

    const sheet = getOpenSheet();
    expect(sheet?.kind === 'wallet' && sheet.request.title).toBe(
      'Moves to',
    );
    expect(ledger()).toEqual([]);
    await act(async () => dismissSheet());
  });

  it('approves the top card, then Not mine ends on All caught up', async () => {
    jest.mocked(playCue).mockClear();
    jest.mocked(celebrate).mockClear();
    seed('p1');
    seed('p2', {
      merchant: 'JAYA GROCER',
      amount: '86.40',
      created_at: AFTER(1),
    });
    await show(<ReviewScreen />);

    expect(screen.getByText('GRAB')).toBeTruthy();
    expect(screen.getByText('Maybank alert')).toBeTruthy();
    expect(screen.getByText('1 of 2')).toBeTruthy();
    expect(
      screen.getByTestId('review.next-card', {
        includeHiddenElements: true,
      }),
    ).toBeTruthy();

    await decide('approve');

    expect(ledger()).toEqual([
      expect.objectContaining({
        merchant: 'GRAB',
        amount: '12.00',
        wallet_id: MAYBANK,
      }),
    ]);
    expect(screen.getByText('JAYA GROCER')).toBeTruthy();
    expect(screen.getByText('2 of 2')).toBeTruthy();

    await decide('notMine');

    expect(store.proposedTransactions$.peek().p2).toMatchObject({
      status: 'rejected',
      deleted: false,
    });
    expect(ledger()).toHaveLength(1);
    expect(screen.getByText('All caught up')).toBeTruthy();
    expect(
      screen.getByText(
        /^1 approved, 1 not mine\. RM12\.00 now counts in \w+\.$/,
      ),
    ).toBeTruthy();
    expect(screen.getByText('Done')).toBeTruthy();
    expect(jest.mocked(playCue).mock.calls).toEqual([
      ['pop'],
      ['pop'],
      ['chime'],
    ]);
    expect(celebrate).toHaveBeenCalledTimes(1);
  });

  describe('a likely duplicate', () => {
    const TNG = '00000000-0000-4000-8000-00000000000b';
    const THEN = new Date(Date.now() - 60_000).toISOString();

    function ledgerRow(over: Record<string, unknown> = {}) {
      store.transactions$.t1.set({
        id: 't1',
        user_id: 'user-1',
        wallet_id: MAYBANK,
        amount: '12.00',
        currency: 'MYR',
        type: 'expense',
        merchant: 'GRAB',
        category_id: FOOD,
        transaction_date: THEN,
        created_at: THEN,
        metadata: { source: 'notification' },
        deleted: false,
        ...over,
      });
    }

    /** What Home and Budget count this month, from the real ledger rows. */
    const spent = () => {
      const now = new Date();
      return buildMoneyMonth(
        {
          transactions: ledger().flatMap(
            (row) => toFinanceTransaction(row) ?? [],
          ),
          categories: [],
          budgets: [],
          monthlyTotalMinor: null,
          bills: [],
          overrides: [],
          debts: [],
        },
        {
          month: deviceCalendar.monthKey(now),
          currency: 'MYR' as CurrencyCode,
          now,
          calendar: deviceCalendar,
        },
      ).spentMinor;
    };

    it('Same payment leaves one ledger row, counted once, and Undo brings the card back', async () => {
      ledgerRow();
      seed('p1', { transaction_date: new Date().toISOString() });
      await show(<ReviewScreen />);

      expect(
        await screen.findByText('Maybe a duplicate'),
      ).toBeTruthy();
      expect(screen.getByText('Approve keeps both.')).toBeTruthy();
      expect(screen.queryByTestId('review.similar')).toBeNull();

      await act(
        async () =>
          await fireEvent.press(
            screen.getByTestId('review.same-payment'),
          ),
      );

      expect(ledger()).toHaveLength(1);
      expect(spent()).toBe(1200);
      expect(screen.getByText('All caught up')).toBeTruthy();
      expect(
        screen.getByText(/^0 approved, 0 not mine, 1 counted once\./),
      ).toBeTruthy();
      expect(store.proposedTransactions$.peek().p1?.deleted).not.toBe(
        false,
      );
      expect(store.transactions$.peek().t1?.metadata).toMatchObject({
        pairing: { kind: 'same_purchase', absorbed: { id: 'p1' } },
      });

      await act(async () => undoToast());

      expect(screen.getByText('GRAB')).toBeTruthy();
      expect(store.proposedTransactions$.peek().p1).toMatchObject({
        status: 'pending',
        deleted: false,
      });
      expect(
        (
          store.transactions$.peek().t1?.metadata as {
            pairing?: unknown;
          }
        ).pairing,
      ).toBeUndefined();
    });

    it('Approve keeps both, as the card says', async () => {
      ledgerRow();
      seed('p1', { transaction_date: new Date().toISOString() });
      await show(<ReviewScreen />);
      await screen.findByText('Maybe a duplicate');

      await decide('approve');

      expect(ledger()).toHaveLength(2);
      expect(spent()).toBe(2400);
    });

    it("It's a transfer rewrites both sides as one transfer, spending nothing", async () => {
      store.wallets$[TNG].set({
        id: TNG,
        currency: 'MYR',
        type: 'ewallet',
        name: 'TNG',
        deleted: false,
      });
      financeProjection$.walletsById[TNG].set(
        financeWallet({
          id: TNG,
          userId: 'user-1',
          name: 'TNG',
          type: 'ewallet',
        }),
      );
      ledgerRow({ merchant: 'TNG DIGITAL' });
      seed('p1', {
        source_app: 'my.com.tngdigital.ewallet',
        type: 'income',
        wallet_id: TNG,
        merchant: null,
        category_id: null,
        transaction_date: new Date().toISOString(),
      });
      await show(<ReviewScreen />);

      await act(async () => {
        await screen.findByTestId('review.its-a-transfer');
        await fireEvent.press(
          screen.getByTestId('review.its-a-transfer'),
        );
      });

      expect(ledger()).toEqual([
        expect.objectContaining({
          type: 'transfer',
          wallet_id: MAYBANK,
          transfer_to_wallet_id: TNG,
          category_id: null,
          merchant: null,
        }),
      ]);
      expect(spent()).toBe(0);
    });

    it('a card that already counts another alert quotes it and can separate them', async () => {
      seed('p1', {
        pairing: {
          kind: 'same_purchase',
          before: { merchant: 'TNG DIGITAL' },
          absorbed: {
            id: '00000000-0000-4000-9000-000000000001',
            sourceType: 'notification',
            sourceApp: 'com.maybank2u.life',
            sourceText: null,
            sourceImageUri: null,
            notificationTitle: 'Alert',
            notificationBody:
              'Payment of RM12.00 to GRAB was successful.',
            notificationReceivedAt: THEN,
            aiReasoning: null,
            aiConfidence: null,
            walletId: MAYBANK,
            walletHint: null,
            transferToWalletId: null,
            transferToWalletHint: null,
            amountMinor: 1200,
            currency: 'MYR',
            type: 'expense',
            description: null,
            merchant: 'GRAB',
            categoryId: null,
            categoryHint: null,
            transactionDate: THEN,
          },
        },
      });
      await show(<ReviewScreen />);

      expect(screen.getByText('Same payment')).toBeTruthy();
      expect(
        screen.getByText(
          'Counted once with the Maybank alert: “Payment of RM12.00 to GRAB was successful.”',
        ),
      ).toBeTruthy();

      await act(
        async () =>
          await fireEvent.press(
            screen.getByTestId('review.not-same-payment'),
          ),
      );

      expect(store.proposedTransactions$.peek().p1).toMatchObject({
        merchant: 'TNG DIGITAL',
        pairing: null,
      });
      expect(
        store.proposedTransactions$.peek()[
          '00000000-0000-4000-9000-000000000001'
        ],
      ).toMatchObject({
        status: 'pending',
        merchant: 'GRAB',
        deleted: false,
      });
    });

    it("It's spending turns a misread transfer back into an expense in Review", async () => {
      store.wallets$[TNG].set({
        id: TNG,
        currency: 'MYR',
        type: 'ewallet',
        name: 'TNG',
        deleted: false,
      });
      seed('p1', {
        type: 'transfer',
        wallet_id: MAYBANK,
        transfer_to_wallet_id: TNG,
        merchant: 'ALI BIN ABU',
        category_id: null,
        description: "Touch 'n Go reload",
      });
      await show(<ReviewScreen />);

      expect(
        screen.getByText('Approve keeps it a transfer.'),
      ).toBeTruthy();
      await act(
        async () =>
          await fireEvent.press(
            screen.getByTestId('review.not-a-transfer'),
          ),
      );

      expect(store.proposedTransactions$.peek().p1).toMatchObject({
        type: 'expense',
        wallet_id: MAYBANK,
        transfer_to_wallet_id: null,
        merchant: 'ALI BIN ABU',
        status: 'pending',
      });
      expect(screen.getByText('ALI BIN ABU')).toBeTruthy();
      expect(ledger()).toEqual([]);
    });
  });

  it('Undo on the toast removes the ledger row and brings the card back', async () => {
    seed('p1');
    await show(<ReviewScreen />);

    await decide('approve');
    expect(screen.getByText('All caught up')).toBeTruthy();

    await act(async () => undoToast());

    expect(ledger()).toEqual([]);
    expect(screen.getByText('GRAB')).toBeTruthy();
    expect(screen.getByText('1 of 1')).toBeTruthy();
  });

  it.each([
    ['Approve', 'approve', 'approved'],
    ['Not mine', 'notMine', 'rejected'],
  ] as const)(
    'Undo after %s puts the card back on top of the next one',
    async (_name, action, status) => {
      seed('p1');
      seed('p2', { merchant: 'JAYA GROCER', created_at: AFTER(1) });
      await show(<ReviewScreen />);

      await decide(action);
      expect(store.proposedTransactions$.p1.status.peek()).toBe(
        status,
      );
      expect(screen.getByText('JAYA GROCER')).toBeTruthy();
      expect(screen.queryByText('GRAB')).toBeNull();

      await act(async () => undoToast());

      expect(store.proposedTransactions$.p1.status.peek()).toBe(
        'pending',
      );
      expect(screen.getByText('GRAB')).toBeTruthy();
      expect(screen.queryByText('JAYA GROCER')).toBeNull();
      expect(screen.getByText('1 of 2')).toBeTruthy();

      await decide('notMine');
      expect(screen.getByText('JAYA GROCER')).toBeTruthy();
      expect(screen.getByText('2 of 2')).toBeTruthy();
    },
  );

  describe('when it was captured', () => {
    it('says how long ago an older capture was, beside its date and time', async () => {
      seed('p1', {
        notification_received_at: new Date(
          Date.now() - 3 * 86_400_000,
        ).toISOString(),
      });
      await show(<ReviewScreen />);

      expect(screen.getByText(/ at .*, 3 days ago$/)).toBeTruthy();
      expect(
        screen.getByTestId('review.summary').props.accessibilityLabel,
      ).toMatch(/, 3 days ago/);
    });

    it('says nothing more for a capture from today', async () => {
      seed('p1', {
        notification_received_at: new Date().toISOString(),
      });
      await show(<ReviewScreen />);

      expect(screen.queryByText(/ago/)).toBeNull();
    });
  });

  describe('where it was captured', () => {
    const { reverseGeocodeAsync } = jest.requireMock(
      'expo-location',
    ) as { reverseGeocodeAsync: jest.Mock };
    const spot = (name: string | null) => ({
      latitude: 3.1579,
      longitude: 101.7123,
      name,
      capturedAt: '2026-10-14T04:41:00.000Z',
    });
    afterEach(() => {
      clearProposalLocationSnapshot('p1');
      reverseGeocodeAsync.mockReset().mockResolvedValue([]);
    });

    it('shows the place saved with the capture', async () => {
      saveProposalLocationSnapshot(
        'p1',
        spot(
          'Jaya Grocer, Jalan Ampang, Kuala Lumpur, Wilayah Persekutuan',
        ),
      );
      seed('p1');
      await show(<ReviewScreen />);

      expect(screen.getByTestId('review.place')).toHaveTextContent(
        'Jaya Grocer, Kuala Lumpur',
      );
      expect(
        screen.getByTestId('review.summary').props.accessibilityLabel,
      ).toMatch(/At Jaya Grocer, Kuala Lumpur/);
      expect(reverseGeocodeAsync).not.toHaveBeenCalled();
    });

    it('names a spot saved with coordinates only through the device geocoder', async () => {
      reverseGeocodeAsync.mockResolvedValue([
        {
          name: 'Suria KLCC',
          street: 'Jalan Ampang',
          city: 'Kuala Lumpur',
          region: 'Wilayah Persekutuan',
        },
      ]);
      saveProposalLocationSnapshot('p1', spot(null));
      seed('p1');
      await show(<ReviewScreen />);

      expect(screen.getByTestId('review.place')).toHaveTextContent(
        'Suria KLCC, Kuala Lumpur',
      );
    });

    it('says Pinned place when the geocoder finds no name', async () => {
      saveProposalLocationSnapshot('p1', spot(null));
      seed('p1');
      await show(<ReviewScreen />);

      expect(screen.getByTestId('review.place')).toHaveTextContent(
        'Pinned place',
      );
    });

    it('has no place line for a capture without a place', async () => {
      seed('p1');
      await show(<ReviewScreen />);

      expect(screen.queryByTestId('review.place')).toBeNull();
    });
  });

  describe('the source row pill', () => {
    const filed = (count: number, merchant = 'GRAB') =>
      Object.fromEntries(
        Array.from({ length: count }, (_, index) => [
          `t${index}`,
          {
            id: `t${index}`,
            userId: 'user-1',
            walletId: MAYBANK,
            amountMinor: 1200 as MinorAmount,
            currency: 'MYR' as CurrencyCode,
            type: 'expense' as const,
            analysisExcluded: false,
            debtActivityId: null,
            categoryId: FOOD,
            transferToWalletId: null,
            linkedTransactionId: null,
            description: null,
            merchant,
            notes: null,
            transactionDate: '2026-10-01T04:00:00.000Z',
            locationLatitude: null,
            locationLongitude: null,
            locationName: null,
            autoAdded: false,
            balanceCorrection: false,
            createdAt: '2026-10-01T04:00:00.000Z',
          },
        ]),
      );

    it.each([
      [14, 'Usual for you'],
      [3, 'Usual for you'],
      [2, 'Seen before'],
      [1, 'Seen before'],
    ])('a merchant filed %i times reads %s', async (count, label) => {
      seed('p1');
      financeProjection$.transactionsById.set(filed(count));
      await show(<ReviewScreen />);
      expect(screen.getByText(label)).toBeTruthy();
    });

    it('shows no pill for a merchant never filed', async () => {
      seed('p1');
      financeProjection$.transactionsById.set(
        filed(14, 'Jaya Grocer'),
      );
      await show(<ReviewScreen />);
      expect(screen.queryByText('Usual for you')).toBeNull();
      expect(screen.queryByText('Seen before')).toBeNull();
    });

    it('lets Needs a wallet outrank a merchant filed 14 times', async () => {
      seed('p1', { wallet_id: null });
      store.wallets$.set({});
      financeProjection$.walletsById.set({});
      financeProjection$.transactionsById.set(filed(14));
      await show(<ReviewScreen />);
      expect(screen.getByText('Needs a wallet')).toBeTruthy();
      expect(screen.queryByText('Usual for you')).toBeNull();
    });
  });

  describe('the card underneath', () => {
    const SECOND = {
      merchant: 'JAYA GROCER',
      amount: '86.40',
      created_at: AFTER(1),
    };
    const hidden = { includeHiddenElements: true };

    it('is already rendered with its own content, hidden from a screen reader', async () => {
      seed('p1');
      seed('p2', SECOND);
      await show(<ReviewScreen />);

      expect(screen.getByText('JAYA GROCER', hidden)).toBeTruthy();
      expect(screen.getByText('−RM86.40', hidden)).toBeTruthy();
      expect(screen.queryByText('JAYA GROCER')).toBeNull();
    });

    it('is the same mounted card when it comes on top, with no remount to flash', async () => {
      seed('p1');
      seed('p2', SECOND);
      await show(<ReviewScreen />);
      const waiting = screen.getByText('JAYA GROCER', hidden);

      await decide('approve');

      expect(screen.getByText('JAYA GROCER')).toBe(waiting);
    });

    it('already carries its duplicate warning before it comes on top', async () => {
      store.transactions$.t1.set({
        id: 't1',
        user_id: 'user-1',
        wallet_id: MAYBANK,
        amount: '86.40',
        currency: 'MYR',
        type: 'expense',
        merchant: 'JAYA GROCER',
        category_id: FOOD,
        transaction_date: new Date(Date.now() - 60_000).toISOString(),
        created_at: new Date(Date.now() - 60_000).toISOString(),
        metadata: { source: 'notification' },
        deleted: false,
      });
      seed('p1');
      seed('p2', {
        ...SECOND,
        transaction_date: new Date().toISOString(),
      });
      await show(<ReviewScreen />);

      expect(
        await screen.findByText('Maybe a duplicate', hidden),
      ).toBeTruthy();
      expect(screen.queryByText('Maybe a duplicate')).toBeNull();
    });

    it('is the card an Undo covers, with no third card left under it', async () => {
      seed('p1');
      seed('p2', SECOND);
      await show(<ReviewScreen />);
      await decide('approve');
      const shown = screen.getByText('JAYA GROCER');

      await act(async () => undoToast());

      expect(screen.getByText('GRAB')).toBeTruthy();
      expect(screen.getByText('JAYA GROCER', hidden)).toBe(shown);
      expect(screen.queryByText('JAYA GROCER')).toBeNull();
    });

    it('is not there behind the last card', async () => {
      seed('p1');
      await show(<ReviewScreen />);
      expect(
        screen.queryByTestId('review.next-card', hidden),
      ).toBeNull();
    });
  });

  describe('what the card leaves out', () => {
    it("shows neither the AI reasoning nor the budget left, and keeps Don't ask about similar", async () => {
      seed('p1');
      await show(<ReviewScreen />);
      expect(
        screen.queryByText(
          'You filed GRAB under Food & Dining 14 times.',
        ),
      ).toBeNull();
      expect(screen.queryByText(/left after this/)).toBeNull();
      expect(screen.queryByText(/No budget for/)).toBeNull();
      expect(screen.getByTestId('review.similar')).toBeTruthy();
    });

    it('keeps the duplicate explanation the user decides on', async () => {
      store.transactions$.t1.set({
        id: 't1',
        user_id: 'user-1',
        wallet_id: MAYBANK,
        amount: '12.00',
        currency: 'MYR',
        type: 'expense',
        merchant: 'GRAB',
        category_id: FOOD,
        transaction_date: new Date(Date.now() - 60_000).toISOString(),
        created_at: new Date(Date.now() - 60_000).toISOString(),
        metadata: { source: 'notification' },
        deleted: false,
      });
      seed('p1', { transaction_date: new Date().toISOString() });
      await show(<ReviewScreen />);
      expect(
        await screen.findByText(
          /^You may already have this: GRAB RM12\.00 on /,
        ),
      ).toBeTruthy();
    });
  });

  describe('deciding without a swipe', () => {
    const actions = () =>
      screen.getByTestId('review.summary').props
        .accessibilityActions as { name: string; label: string }[];

    it('offers a screen reader the two decisions, with the amount on Approve', async () => {
      seed('p1');
      await show(<ReviewScreen />);
      expect(actions()).toEqual([
        { name: 'approve', label: 'Approve −RM12.00' },
        { name: 'notMine', label: 'Not mine. Nothing gets added' },
      ]);
    });

    it('offers Pick wallet in place of Approve when there is no wallet', async () => {
      seed('p1', { wallet_id: null });
      store.wallets$.set({});
      financeProjection$.walletsById.set({});
      await show(<ReviewScreen />);
      expect(actions()[0]).toEqual({
        name: 'approve',
        label: 'Pick wallet',
      });
    });

    it('offers nothing while a field edits', async () => {
      seed('p1');
      await show(<ReviewScreen />);
      await fireEvent.press(screen.getByTestId('review.amount.edit'));
      expect(actions()).toEqual([]);
    });

    it('keeps Recently reviewed reachable while cards wait', async () => {
      seed('p1');
      seed('p2', { merchant: 'JAYA GROCER', created_at: AFTER(1) });
      await show(<ReviewScreen />);
      await decide('notMine');
      expect(
        screen.getByTestId('review.history.toggle'),
      ).toBeTruthy();
    });

    it("reaches an older Don't ask about similar rule while cards wait and nothing was reviewed", async () => {
      seed('p1');
      store.autoAddRules$.set({
        'rule-1': {
          id: 'rule-1',
          user_id: 'user-1',
          merchant_key: 'spotify',
          source_app: 'com.spotify.music',
          wallet_id: 'w1',
          category_id: 'c1',
          deleted: false,
        },
      });
      await show(<ReviewScreen />);
      expect(screen.getByText('Recently reviewed')).toBeTruthy();
      await fireEvent.press(
        screen.getByTestId('review.history.toggle'),
      );
      expect(
        screen.getByTestId('review.rule.spotify.ask-again'),
      ).toBeTruthy();
    });
  });

  describe('the swipe', () => {
    const { BEGAN, ACTIVE, END } = State;
    const pan = (id: string) =>
      getByGestureTestId(`review.pan.${id}`);
    const y = 400;
    /** The width the test renderer's window reports. */
    const WINDOW_WIDTH = 750;

    async function swipe(startX: number, travel: number, id = 'p1') {
      await act(async () =>
        fireGestureHandler<PanGesture>(pan(id), [
          {
            state: BEGAN,
            absoluteX: startX,
            absoluteY: y,
            translationX: 0,
          },
          {
            state: ACTIVE,
            absoluteX: startX,
            absoluteY: y,
            translationX: 0,
          },
          {
            state: ACTIVE,
            absoluteX: startX + travel,
            absoluteY: y,
            translationX: travel,
          },
          {
            state: END,
            absoluteX: startX + travel,
            absoluteY: y,
            translationX: travel,
            velocityX: 0,
            velocityY: 0,
          },
        ]),
      );
    }

    /** The detector registers the enabled pan from a setImmediate. */
    const settle = () =>
      act(async () => {
        await new Promise(setImmediate);
      });

    async function showSettled() {
      await show(<ReviewScreen />);
      await settle();
    }

    describe('card after card', () => {
      type NativeModule = Record<
        | 'createGestureHandler'
        | 'setGestureHandlerConfig'
        | 'dropGestureHandler',
        (...args: never[]) => void
      >;
      const nativeModule = (
        jest.requireMock(
          'react-native-gesture-handler/lib/module/RNGestureHandlerModule',
        ) as {
          default: NativeModule;
        }
      ).default;
      /** The handlers the native side holds, each attached to one view, and whether each is on. */
      const native = new Map<number, boolean>();
      const handlersOn = () =>
        [...native].filter(([, on]) => on).map(([tag]) => tag);

      beforeEach(() => {
        native.clear();
        mockCardMounts.clear();
        const set = (tag: number, config: { enabled?: boolean }) => {
          native.set(tag, config.enabled !== false);
        };
        jest
          .spyOn(nativeModule, 'createGestureHandler')
          .mockImplementation(((
            _name: string,
            tag: number,
            config: { enabled?: boolean },
          ) => set(tag, config)) as never);
        jest
          .spyOn(nativeModule, 'setGestureHandlerConfig')
          .mockImplementation(set as never);
        jest
          .spyOn(nativeModule, 'dropGestureHandler')
          .mockImplementation(((tag: number) => {
            native.delete(tag);
          }) as never);
      });

      afterEach(() => {
        jest.restoreAllMocks();
      });

      it('turns on the handler already on the waiting card, so the next swipe lands, and so does the one after', async () => {
        seed('p1');
        seed('p2', { merchant: 'JAYA GROCER', created_at: AFTER(1) });
        seed('p3', { merchant: 'KEDAI ABC', created_at: AFTER(2) });
        seed('p4', { merchant: 'TESCO', created_at: AFTER(3) });
        await showSettled();

        const onP1 = handlersOn();
        expect(onP1).toHaveLength(1);
        const [onP2] = [...native.keys()].filter(
          (tag) => tag !== onP1[0],
        );

        await swipe(100, 250, 'p1');
        await settle();

        expect(ledger()).toEqual([
          expect.objectContaining({ merchant: 'GRAB' }),
        ]);
        expect(screen.getByText('JAYA GROCER')).toBeTruthy();
        expect(handlersOn()).toEqual([onP2]);

        const [onP3] = [...native.keys()].filter(
          (tag) => tag !== onP2,
        );

        await swipe(500, -250, 'p2');
        await settle();

        expect(store.proposedTransactions$.peek().p2).toMatchObject({
          status: 'rejected',
        });
        expect(screen.getByText('KEDAI ABC')).toBeTruthy();
        expect(handlersOn()).toEqual([onP3]);

        await swipe(100, 250, 'p3');
        await settle();

        expect(ledger()).toEqual([
          expect.objectContaining({ merchant: 'GRAB' }),
          expect.objectContaining({ merchant: 'KEDAI ABC' }),
        ]);
      });

      it('keeps a card mounted once from under to top', async () => {
        seed('p1');
        seed('p2', { merchant: 'JAYA GROCER', created_at: AFTER(1) });
        seed('p3', { merchant: 'KEDAI ABC', created_at: AFTER(2) });
        await showSettled();

        await swipe(100, 250, 'p1');
        await settle();

        expect(screen.getByText('JAYA GROCER')).toBeTruthy();
        expect(Object.fromEntries(mockCardMounts)).toEqual({
          p1: 1,
          p2: 1,
          p3: 1,
        });
      });
    });

    it('a short drag from near the right edge approves what it highlighted', async () => {
      seed('p1');
      await showSettled();
      await swipe(WINDOW_WIDTH - 50, 31);
      expect(ledger()).toEqual([
        expect.objectContaining({ merchant: 'GRAB' }),
      ]);
    });

    it('the same drag from the left is too short, and writes nothing', async () => {
      seed('p1');
      await showSettled();
      await swipe(40, 31);
      expect(ledger()).toEqual([]);
      expect(screen.getByText('GRAB')).toBeTruthy();
    });

    it('a swipe right with no wallet asks for one and writes nothing', async () => {
      seed('p1', { wallet_id: null });
      store.wallets$.set({});
      financeProjection$.walletsById.set({});
      await showSettled();
      await swipe(100, 200);
      expect(getOpenSheet()?.kind).toBe('wallet');
      expect(ledger()).toEqual([]);
      await act(async () => dismissSheet());
    });
  });

  describe('the source icon', () => {
    const MAYBANK_ICON = 'data:image/png;base64,bWF5YmFuaw==';
    const JAYA_ICON = 'data:image/png;base64,amF5YQ==';
    const icons = () =>
      screen.container
        .queryAll(
          (node) => node.type === 'ViewManagerAdapter_ExpoImage',
        )
        .map(
          (image) => (image.props.source as { uri: string }[])[0].uri,
        );

    it("shows the installed app's icon in place of the bell", async () => {
      mockInstalledApps.set('com.maybank2u.life', {
        label: 'Maybank',
        iconUri: MAYBANK_ICON,
      });
      seed('p1');
      await show(<ReviewScreen />);
      expect(icons()).toEqual([MAYBANK_ICON]);
      expect(mockGetInstalledAppInfo).not.toHaveBeenCalled();
    });

    it('loads the icon when the cache is cold, for the card underneath too', async () => {
      seed('p1');
      seed('p2', {
        source_app: 'my.jaya',
        merchant: 'JAYA',
        created_at: AFTER(1),
      });
      const answers: (() => void)[] = [];
      mockGetInstalledAppInfo.mockImplementation(
        (name) =>
          new Promise((answer) => {
            answers.push(() =>
              answer({
                iconUri:
                  name === 'my.jaya' ? JAYA_ICON : MAYBANK_ICON,
              }),
            );
          }),
      );
      await show(<ReviewScreen />);
      expect(icons()).toEqual([]);

      await act(async () => answers.forEach((answer) => answer()));

      expect(
        mockGetInstalledAppInfo.mock.calls
          .map(([name]) => name)
          .sort(),
      ).toEqual(['com.maybank2u.life', 'my.jaya']);
      expect(icons().sort()).toEqual(
        [JAYA_ICON, MAYBANK_ICON].sort(),
      );
    });

    it('keeps the bell when no icon is known', async () => {
      seed('p1');
      await show(<ReviewScreen />);
      await act(async () => {});
      expect(icons()).toEqual([]);
    });

    it('never asks for an app icon on a chat or receipt capture', async () => {
      seed('p1', {
        source_type: 'text',
        source_text: 'Lunch',
        source_app: 'com.maybank2u.life',
      });
      await show(<ReviewScreen />);
      await act(async () => {});
      expect(icons()).toEqual([]);
      expect(mockGetInstalledAppInfo).not.toHaveBeenCalled();
    });
  });

  describe('the card height', () => {
    const LONG_QUOTE =
      'MAYBANK: You have spent a good deal at a place with a very long name. '.repeat(
        6,
      );
    const LONG_NAME =
      'RESTORAN NASI KANDAR WITH A VERY LONG NAME INDEED '.repeat(4);
    const cardHeight = () =>
      StyleSheet.flatten(
        screen.getByTestId('review.body').props.style,
      ).height;
    const quoteLines = (text: string) =>
      screen.getByText(`“${text}”`).props.numberOfLines as number;

    it('is 560 for a short card and for the fullest one', async () => {
      seed('short', {
        source_type: 'text',
        source_text: 'Lunch',
        notification_body: null,
      });
      await show(<ReviewScreen />);
      expect(cardHeight()).toBe(560);
      expect(quoteLines('Lunch')).toBe(3);

      await act(() => {
        store.proposedTransactions$.set({});
        seed('long', {
          merchant: LONG_NAME,
          notification_body: LONG_QUOTE,
          pairing: {
            kind: 'same_purchase',
            before: { merchant: 'TNG DIGITAL' },
            absorbed: {
              id: '00000000-0000-4000-9000-000000000001',
              sourceType: 'notification',
              sourceApp: 'com.maybank2u.life',
              sourceText: null,
              sourceImageUri: null,
              notificationTitle: 'Alert',
              notificationBody: LONG_QUOTE,
              notificationReceivedAt: new Date().toISOString(),
              aiReasoning: null,
              aiConfidence: null,
              walletId: MAYBANK,
              walletHint: null,
              transferToWalletId: null,
              transferToWalletHint: null,
              amountMinor: 1200,
              currency: 'MYR',
              type: 'expense',
              description: null,
              merchant: 'GRAB',
              categoryId: null,
              categoryHint: null,
              transactionDate: new Date().toISOString(),
            },
          },
        });
      });
      await act(async () => {});

      expect(cardHeight()).toBe(560);
      expect(screen.getByText(LONG_NAME).props.numberOfLines).toBe(1);
      expect(quoteLines(LONG_QUOTE)).toBe(2);
      expect(
        screen.getByTestId('review.not-same-payment'),
      ).toBeTruthy();
      expect(screen.getByTestId('review.similar')).toBeTruthy();
    });

    it('clamps to a short deck, where the quote gives way before any control', async () => {
      seed('p1', { notification_body: LONG_QUOTE });
      await render(<ReviewScreen />);
      await act(async () => {});
      await fireEvent(screen.getByTestId('review.deck'), 'layout', {
        nativeEvent: { layout: { width: 312, height: 438 } },
      });

      expect(cardHeight()).toBe(422);
      expect(screen.queryByText(`“${LONG_QUOTE}”`)).toBeNull();
      expect(screen.getByTestId('review.similar')).toBeTruthy();
      expect(screen.getByTestId('review.wallet')).toBeTruthy();
    });
  });

  describe('the field list', () => {
    const labels = (...testIDs: string[]) =>
      testIDs.map(
        (id) => screen.getByTestId(id).props.accessibilityLabel,
      );

    it('lists Type, Category and Wallet on an expense, each as a row with its value', async () => {
      seed('p1');
      await show(<ReviewScreen />);

      expect(
        labels('review.type', 'review.category', 'review.wallet'),
      ).toEqual([
        'Type Expense. Change type',
        'Category Food & Dining. Change category',
        'Wallet Maybank. Change wallet',
      ]);
      expect(screen.getByText('Type')).toBeTruthy();
      expect(screen.getByText('Category')).toBeTruthy();
      expect(screen.getByText('Wallet')).toBeTruthy();
      expect(screen.queryByText('Moves to')).toBeNull();
    });

    it('lists Type, Wallet and Moves to on a transfer, asking for the wallet it lacks', async () => {
      seed('p1', {
        type: 'transfer',
        transfer_to_wallet_id: null,
        category_id: null,
      });
      await show(<ReviewScreen />);

      expect(
        labels('review.type', 'review.wallet', 'review.destination'),
      ).toEqual([
        'Type Transfer. Change type',
        'Wallet Maybank. Change wallet',
        'Pick a wallet',
      ]);
      expect(screen.getByText('Moves to')).toBeTruthy();
      expect(screen.getByText('Pick a wallet')).toBeTruthy();
      expect(screen.queryByText('Category')).toBeNull();
    });
  });

  it('shows the compact wallet name on its row and speaks the full one', async () => {
    seed('p1');
    financeProjection$.walletsById[MAYBANK].name.set(
      'Maybank Savings',
    );
    await show(<ReviewScreen />);
    expect(screen.getByText('Maybank')).toBeTruthy();
    expect(screen.queryByText('Maybank Savings')).toBeNull();
    expect(
      screen.getByLabelText('Wallet Maybank Savings. Change wallet'),
    ).toBeTruthy();
  });

  it('asks for a wallet instead of approving a capture without one', async () => {
    seed('p1', { wallet_id: null });
    store.wallets$.set({});
    financeProjection$.walletsById.set({});
    await show(<ReviewScreen />);

    expect(screen.getByText('Needs a wallet')).toBeTruthy();
    await decide('approve');

    expect(getOpenSheet()?.kind).toBe('wallet');
    expect(ledger()).toEqual([]);
  });

  it('puts the capture named by id first', async () => {
    seed('p1');
    seed('p2', { merchant: 'JAYA GROCER', created_at: AFTER(1) });
    mockParams = { id: 'p2' };
    await show(<ReviewScreen />);

    expect(screen.getByText('JAYA GROCER')).toBeTruthy();
    expect(screen.queryByText('GRAB')).toBeNull();
  });

  it('edits the amount in place, and Approve writes the edited amount', async () => {
    seed('p1');
    await show(<ReviewScreen />);

    await fireEvent.press(screen.getByTestId('review.amount.edit'));
    await fireEvent.changeText(
      screen.getByTestId('review.amount.input'),
      '15.50',
    );
    await fireEvent.press(screen.getByTestId('review.amount.save'));
    expect(screen.getByText('−RM15.50')).toBeTruthy();

    await decide('approve');
    expect(ledger()).toEqual([
      expect.objectContaining({ amount: '15.50' }),
    ]);
  });

  it("Don't ask about similar adds an auto-add rule on Approve, and the summary counts both answers", async () => {
    seed('p1');
    seed('p2', { merchant: 'JAYA GROCER', created_at: AFTER(1) });
    await show(<ReviewScreen />);

    await fireEvent.press(screen.getByTestId('review.similar'));
    await decide('approve');
    const rules = jest.requireMock('@/lib/store')
      .autoAddRules$ as Rows;
    expect(Object.values(rules.peek())).toEqual([
      expect.objectContaining({
        merchant_key: 'grab',
        wallet_id: MAYBANK,
        category_id: FOOD,
      }),
    ]);

    await decide('notMine');
    expect(store.proposedTransactions$.p2.status.peek()).toBe(
      'rejected',
    );
    expect(
      screen.getByText(/^1 approved, 1 not mine\. /),
    ).toBeTruthy();
  });

  it('shows Nothing to review when the queue is empty', async () => {
    await show(<ReviewScreen />);
    expect(screen.getByText('Nothing to review')).toBeTruthy();
    expect(screen.getByText('0 left')).toBeTruthy();
  });
});

describe('Recently reviewed', () => {
  const { router } = jest.requireMock('expo-router') as {
    router: { push: jest.Mock };
  };
  const hoursAgo = (hours: number) =>
    new Date(Date.now() - hours * 3_600_000).toISOString();
  // Not a count of hours back: 26 hours ago is two days back for the first two hours of a day.
  const yesterdayAt = (hour: number) => {
    const day = new Date();
    day.setDate(day.getDate() - 1);
    day.setHours(hour, 0, 0, 0);
    return day.toISOString();
  };

  function ToastText() {
    const toast = useToast();
    return toast ? <Text>{toast.text}</Text> : null;
  }

  function reviewed(id: string, over: Record<string, unknown>) {
    seed(id, {
      created_at: yesterdayAt(10),
      transaction_date: yesterdayAt(10),
      ...over,
    });
  }

  it('lists the decisions under All caught up, and Move back to review puts a Not mine card back', async () => {
    seed('p1');
    seed('p2', {
      merchant: 'JAYA GROCER',
      amount: '86.40',
      created_at: AFTER(1),
    });
    await show(
      <>
        <ReviewScreen />
        <ToastText />
      </>,
    );

    await decide('approve');
    await decide('notMine');

    expect(screen.getByText('Recently reviewed')).toBeTruthy();
    expect(screen.getByText(/^TODAY, /)).toBeTruthy();
    expect(screen.getByText('Not mine')).toBeTruthy();
    expect(screen.getByText('−RM86.40')).toBeTruthy();
    expect(
      screen.queryByTestId('review.history.p1.move-back'),
    ).toBeNull();

    await act(
      async () =>
        await fireEvent.press(
          screen.getByTestId('review.history.p2.move-back'),
        ),
    );

    expect(store.proposedTransactions$.p2.peek()).toMatchObject({
      status: 'pending',
      reviewed_at: null,
    });
    expect(screen.getByText('JAYA GROCER')).toBeTruthy();
    expect(screen.getByText('2 of 2')).toBeTruthy();
    expect(screen.getByText('Moved back to review')).toBeTruthy();
  });

  it('opens the transaction an approved row created, with its source as the meta', async () => {
    reviewed('ok', {
      status: 'approved',
      reviewed_at: yesterdayAt(12),
      transaction_id: 't1',
    });
    reviewed('no', {
      status: 'rejected',
      reviewed_at: yesterdayAt(13),
      merchant: 'KEDAI ABC',
      source_type: 'text',
    });
    financeProjection$.transactionsById.set({
      t1: {
        id: 't1',
        userId: 'user-1',
        walletId: MAYBANK,
        amountMinor: 1250 as MinorAmount,
        currency: 'MYR' as CurrencyCode,
        type: 'expense',
        analysisExcluded: false,
        debtActivityId: null,
        categoryId: FOOD,
        transferToWalletId: null,
        linkedTransactionId: null,
        description: null,
        merchant: 'GRAB',
        notes: null,
        transactionDate: yesterdayAt(10),
        locationLatitude: null,
        locationLongitude: null,
        locationName: null,
        autoAdded: false,
        balanceCorrection: false,
        createdAt: yesterdayAt(10),
      },
    });
    await show(<ReviewScreen />);

    expect(screen.getByText('Nothing to review')).toBeTruthy();
    expect(screen.getByText(/^YESTERDAY, /)).toBeTruthy();
    expect(screen.getByText('−RM12.50')).toBeTruthy();
    expect(
      screen.getByText('Yesterday at 10:00 am from a notification'),
    ).toBeTruthy();
    expect(
      screen.getByText('Yesterday at 10:00 am from Moni'),
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('review.history.ok'));

    expect(router.push).toHaveBeenLastCalledWith({
      pathname: '/transaction/[id]',
      params: { id: 't1' },
    });
  });

  it('lists what Moni added without asking this week under Added for you', async () => {
    const row = (id: string, autoAdded: boolean, hours: number) => ({
      id,
      userId: 'user-1',
      walletId: MAYBANK,
      amountMinor: 10000 as MinorAmount,
      currency: 'MYR' as CurrencyCode,
      type: 'expense' as const,
      analysisExcluded: false,
      debtActivityId: null,
      categoryId: FOOD,
      transferToWalletId: null,
      linkedTransactionId: null,
      description: null,
      merchant: `SHOP ${id}`,
      notes: null,
      transactionDate: hoursAgo(hours),
      locationLatitude: null,
      locationLongitude: null,
      locationName: null,
      autoAdded,
      balanceCorrection: false,
      createdAt: hoursAgo(hours),
    });
    financeProjection$.transactionsById.set({
      a1: row('a1', true, 20),
      a2: row('a2', true, 24 * 9),
      m1: row('m1', false, 20),
    });
    await show(<ReviewScreen />);

    expect(screen.getByText('ADDED FOR YOU')).toBeTruthy();
    expect(screen.getByText('SHOP a1')).toBeTruthy();
    expect(screen.queryByText('SHOP a2')).toBeNull();
    expect(screen.queryByText('SHOP m1')).toBeNull();

    await fireEvent.press(screen.getByTestId('review.added.a1'));
    expect(router.push).toHaveBeenLastCalledWith({
      pathname: '/transaction/[id]',
      params: { id: 'a1' },
    });
  });

  it('folds under the deck while captures wait, and Move back to review puts that card on top', async () => {
    seed('p1');
    reviewed('old', {
      status: 'rejected',
      reviewed_at: yesterdayAt(12),
      merchant: 'KEDAI ABC',
    });
    await show(<ReviewScreen />);

    expect(screen.getByText('GRAB')).toBeTruthy();
    expect(screen.queryByText('KEDAI ABC')).toBeNull();

    await act(
      async () =>
        await fireEvent.press(screen.getByText('1 recent review')),
    );

    expect(screen.queryByTestId('review.deck')).toBeNull();
    expect(screen.getByText('KEDAI ABC')).toBeTruthy();

    await act(
      async () =>
        await fireEvent.press(
          screen.getByTestId('review.history.old.move-back'),
        ),
    );
    await fireEvent(screen.getByTestId('review.deck'), 'layout', {
      nativeEvent: { layout: { width: 390, height: 640 } },
    });

    expect(screen.getByText('KEDAI ABC')).toBeTruthy();
    expect(screen.getByText('1 of 2')).toBeTruthy();
    expect(screen.queryByText('1 recent review')).toBeNull();
  });
});
