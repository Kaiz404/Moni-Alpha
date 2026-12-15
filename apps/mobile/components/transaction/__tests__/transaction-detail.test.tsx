import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Keyboard, Linking } from 'react-native';

import TransactionDetailScreen from '@/app/transaction/[id]';
import { dismissSheet, getOpenSheet } from '@/lib/sheet/sheet-store';
import { updateTransaction } from '@/lib/supabase/transactions';
import { dismissToast } from '@/lib/toast/toast-store';
import { type FinanceTransaction, dateLabel } from '@repo/core';
import { deviceCalendar } from '@/lib/dates/device-calendar';

const mockRow: FinanceTransaction = {
  id: 't1',
  userId: 'kai',
  walletId: 'maybank',
  amountMinor: 1500,
  currency: 'MYR',
  type: 'expense',
  analysisExcluded: false,
  debtActivityId: null,
  categoryId: null,
  transferToWalletId: null,
  linkedTransactionId: null,
  description: null,
  merchant: 'SHELL',
  notes: null,
  transactionDate: new Date(2026, 10, 16, 20, 48).toISOString(),
  locationLatitude: null,
  locationLongitude: null,
  locationName: 'Shell Bangsar, Jalan Maarof, Bangsar, Kuala Lumpur',
  placeId: null,
  placeCoordsAt: null,
  autoAdded: false,
  balanceCorrection: false,
  createdAt: new Date(2026, 10, 16, 20, 48).toISOString(),
} as unknown as FinanceTransaction;

let mockHidden: (() => void) | null = null;
let mockRaw: Record<string, unknown> = {
  metadata: { source: 'notification' },
};
const mockSigns: string[] = [];
let mockSplit: {
  splitId: string;
  splitsById: Record<string, unknown>;
  debtsById: Record<string, unknown>;
} | null = null;

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() },
  useLocalSearchParams: () => ({ id: 't1' }),
  useFocusEffect: jest.fn(),
  usePreventRemove: () => () => {},
}));
jest.mock('@/components/ui/page', () => ({
  ...jest.requireActual('@/components/ui/page'),
  Page: ({ children }: { children: ReactNode }) => children,
  PageScroll: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('@legendapp/state/react', () => ({
  useValue: (read: () => unknown) => read(),
}));
jest.mock('@/lib/store', () => ({
  transactions$: { t1: { get: () => mockRaw } },
  wallets$: { get: () => ({}) },
  profilePreferences$: { get: () => ({ currency: 'MYR' }) },
}));
jest.mock('@/lib/finance/selectors', () => ({
  transactionById$: () => () => mockRow,
  transactions$: () => () => [mockRow],
  walletsForUser$: () => () => [
    {
      id: 'maybank',
      name: 'Maybank',
      currency: 'MYR',
      type: 'bank',
      icon: null,
      color: '#7B61FF',
      cardStyleId: null,
    },
  ],
  categoriesForUser$: () => () => [],
  budgetProgress$: () => () => [],
}));
jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ user: { id: 'kai' } }),
}));
jest.mock('@/lib/supabase/merchant-aliases', () => ({
  listMerchantAliases: () => [],
  nameMerchant: jest.fn(),
}));
jest.mock('@/lib/supabase/profile', () => ({
  ensureFinanceTimezone: () => new Promise(() => {}),
}));
jest.mock('@/lib/supabase/recurring-overrides', () => ({
  listRecurringOverrides: () => [],
}));
jest.mock('@/lib/supabase/transactions', () => ({
  updateTransaction: jest.fn(async () => {}),
  deleteTransaction: jest.fn(),
  setTransactionReceipt: jest.fn(),
}));
jest.mock('@/lib/receipts/images', () => ({}));
jest.mock('moni-document-scanner', () => ({
  scanDocument: () => new Promise(() => {}),
}));
jest.mock('@/lib/finance/projection', () => ({
  financeProjection$: {
    transactionsById: {
      get: () => ({
        t1: { ...mockRow, splitId: mockSplit?.splitId ?? null },
      }),
    },
    splitsById: { get: () => mockSplit?.splitsById ?? {} },
    debtsById: { get: () => mockSplit?.debtsById ?? {} },
  },
}));
jest.mock('@/components/capture/receipt-photo', () => {
  const { Image } =
    jest.requireActual<typeof import('expo-image')>('expo-image');
  return {
    ReceiptViewer: ({ uri }: { uri: string }) => (
      <Image
        source={{ uri }}
        accessibilityLabel="The receipt, full screen"
      />
    ),
  };
});
jest.mock('@/lib/supabase/client', () => ({
  supabase: {
    storage: {
      from: (bucket: string) => ({
        createSignedUrl: async (path: string, seconds: number) => {
          mockSigns.push(`${bucket} ${path} ${seconds}`);
          return {
            data: {
              signedUrl: `https://dev.supabase.co/storage/v1/object/sign/${bucket}/${path}?token=t1`,
            },
            error: null,
          };
        },
      }),
    },
  },
}));
jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
  withUniwind: <T,>(component: T) => component,
}));

beforeEach(() => {
  jest
    .spyOn(Keyboard, 'addListener')
    .mockImplementation((event, listener) => {
      if (event === 'keyboardDidHide')
        mockHidden = listener as () => void;
      return { remove: () => {} } as ReturnType<
        typeof Keyboard.addListener
      >;
    });
});
afterEach(async () => {
  await act(() => dismissToast());
  jest.clearAllMocks();
  mockRaw = { metadata: { source: 'notification' } };
  mockSigns.length = 0;
  mockSplit = null;
  dismissSheet();
});

describe('Transaction detail', () => {
  it('puts Split in the pinned bar of a payment you made, and Split asks which of two ways', async () => {
    await render(<TransactionDetailScreen />);
    await fireEvent.press(screen.getByTestId('txn.split'));
    const sheet = getOpenSheet();
    expect(
      sheet?.kind === 'ways' && [
        sheet.request.title,
        sheet.request.ways.map((way) => way.label),
      ],
    ).toEqual([
      'Split RM15.00',
      ['Tell Moni who had what', 'Split it yourself'],
    ]);
  });

  it('leads with your share once the bill is split, lists who owes you, and edits the split from the bar', async () => {
    mockSplit = {
      splitId: 's1',
      splitsById: {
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
                transactionId: 't1',
                method: 'evenly',
                people: ['me', 'ben'],
              },
            ],
          },
        },
      },
      debtsById: {
        d1: {
          id: 'd1',
          splitId: 's1',
          counterpartyName: 'Ben',
          currency: 'MYR',
        },
      },
    };
    await render(<TransactionDetailScreen />);
    expect(screen.getByText('−RM7.50')).toBeTruthy();
    expect(screen.getByText('Your share of RM15.00')).toBeTruthy();
    expect(screen.getByLabelText('Ben, RM7.50')).toBeTruthy();
    expect(screen.getByTestId('txn.edit-split')).toBeTruthy();
    expect(screen.queryByTestId('txn.split')).toBeNull();
  });

  it('says once when a split no longer adds up to the bill', async () => {
    mockSplit = {
      splitId: 's1',
      splitsById: {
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
                transactionId: 't1',
                method: 'amounts',
                amounts: { me: 500, ben: 500 },
              },
            ],
          },
        },
      },
      debtsById: {},
    };
    await render(<TransactionDetailScreen />);
    expect(
      screen.getByText('This split no longer adds up to the bill'),
    ).toBeTruthy();
    expect(screen.getByText('−RM15.00')).toBeTruthy();
    expect(screen.getByTestId('txn.edit-split')).toBeTruthy();
  });

  it('asks for the camera first, then photos, to add a receipt', async () => {
    jest
      .requireActual<{
        default: { measureInWindow: jest.Mock };
      }>('@react-native/jest-preset/jest/MockNativeMethods')
      .default.measureInWindow.mockImplementation(
        (cb: (x: number, y: number, w: number, h: number) => void) =>
          cb(20, 400, 42, 42),
      );
    await render(<TransactionDetailScreen />);
    await act(
      async () =>
        await fireEvent.press(screen.getByTestId('txn.link.receipt')),
    );
    const sheet = getOpenSheet();
    expect(
      sheet?.kind === 'ways' &&
        sheet.request.ways.map((way) => way.label),
    ).toEqual(['Take a photo', 'Choose from your photos']);
  });

  it("shows only the date and time under a notification row's name", async () => {
    await render(<TransactionDetailScreen />);
    expect(
      screen.getByText(
        `${dateLabel(deviceCalendar.dayKey(mockRow.transactionDate), deviceCalendar.dayKey(new Date()))} at 8:48 pm`,
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/Alert says/)).toBeNull();
    expect(
      screen.queryByText('Keeps the slip with this transaction'),
    ).toBeNull();
  });

  it('saves the typed note when the keyboard closes, with no tick to press', async () => {
    await render(<TransactionDetailScreen />);
    await fireEvent.changeText(
      screen.getByTestId('txn.note'),
      '  With Mei ',
    );
    await act(async () => mockHidden?.());
    expect(updateTransaction).toHaveBeenCalledWith('t1', {
      notes: 'With Mei',
    });
    expect(screen.queryByTestId('txn.note.save')).toBeNull();
  });

  it('saves the typed note when the page closes with the keyboard up', async () => {
    const page = await render(<TransactionDetailScreen />);
    await fireEvent.changeText(
      screen.getByTestId('txn.note'),
      'Lunch',
    );
    await act(async () => await page.unmount());
    expect(updateTransaction).toHaveBeenCalledTimes(1);
    expect(updateTransaction).toHaveBeenCalledWith('t1', {
      notes: 'Lunch',
    });
  });

  it('asks before a change of type with a button that reads Confirm', async () => {
    await render(<TransactionDetailScreen />);
    await fireEvent.press(screen.getByTestId('txn.tile.type'));
    const sheet = getOpenSheet();
    expect(sheet?.kind === 'confirm' && sheet.request).toMatchObject({
      title: 'Make this income?',
      confirmLabel: 'Confirm',
      cancelLabel: 'Keep it',
    });
    await act(() => dismissSheet());
  });

  it('shows a stored receipt photo through a signed link and opens it full screen in the app', async () => {
    mockRaw = {
      metadata: { source: 'camera' },
      receipt_image_url: 'kai/t1.jpg',
    };
    const openURL = jest
      .spyOn(Linking, 'openURL')
      .mockResolvedValue(true);
    jest
      .requireActual<{
        default: { measureInWindow: jest.Mock };
      }>('@react-native/jest-preset/jest/MockNativeMethods')
      .default.measureInWindow.mockImplementation(
        (cb: (x: number, y: number, w: number, h: number) => void) =>
          cb(20, 400, 42, 42),
      );
    await render(<TransactionDetailScreen />);
    await act(async () => {});
    const signed =
      'https://dev.supabase.co/storage/v1/object/sign/receipts/kai/t1.jpg?token=t1';
    expect(
      screen.container
        .queryAll(
          (node) => node.type === 'ViewManagerAdapter_ExpoImage',
        )
        .map(
          (image) => (image.props.source as { uri: string }[])[0].uri,
        ),
    ).toEqual([signed]);
    await act(
      async () =>
        await fireEvent.press(screen.getByTestId('txn.link.receipt')),
    );
    expect(openURL).not.toHaveBeenCalled();
    expect(
      screen.getByLabelText('The receipt, full screen').props.source,
    ).toEqual([{ uri: signed }]);
    expect(mockSigns).toEqual(['receipts kai/t1.jpg 3600']);
  });

  it('names the place with no area or open map line under it', async () => {
    await render(<TransactionDetailScreen />);
    expect(screen.getByTestId('txn.link.place')).toHaveProp(
      'accessibilityLabel',
      'Shell Bangsar',
    );
    expect(screen.queryByText(/open map/)).toBeNull();
  });

  it('does not save a note that did not change', async () => {
    const page = await render(<TransactionDetailScreen />);
    await fireEvent(screen.getByTestId('txn.note'), 'blur');
    await act(async () => await page.unmount());
    expect(updateTransaction).not.toHaveBeenCalled();
  });
});
