import 'react-native-gesture-handler/jestSetup';
import type { Observable } from '@legendapp/state';
import {
  darkColors,
  lightColors,
  type ColorRole,
} from '@repo/design';
import { WALLET_COLOURS } from '@repo/core';
import { decimalToMinor } from '@repo/types';
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react-native';

import {
  dismissToast,
  undoToast,
  useToast,
} from '@/lib/toast/toast-store';
import { SheetHost } from '@/components/ui/sheet/sheet-host';
import { dismissSheet } from '@/lib/sheet/sheet-store';
import { financeWallet } from '@/lib/wallets/__tests__/balance-fixture';
import { WalletHero } from '../wallet-hero';

jest.mock('expo-crypto', () => ({
  randomUUID: () => 'correction-1',
}));
jest.mock('@/lib/supabase/client', () => ({
  getUserId: async () => 'user_1',
}));
jest.mock('@/lib/notifications/linked-packages-cache', () => ({
  refreshLinkedPackagesFromStore: jest.fn(),
}));
jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
  withUniwind: <T,>(component: T) => component,
}));
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual<object>('react-native-reanimated/mock'),
  useReducedMotion: () => false,
  useAnimatedKeyboard: () => ({
    height: { get: () => 0 },
    state: { get: () => 0 },
  }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/store', () => {
  const { observable } = jest.requireActual('@legendapp/state');
  return {
    wallets$: observable({
      cash: {
        id: 'cash',
        user_id: 'user_1',
        name: 'Cash',
        currency: 'MYR',
        balance_confirmed_at: '2026-09-04T02:00:00.000Z',
        deleted: false,
      },
    }),
    debts$: observable({}),
    debtActivities$: observable({}),
    splits$: observable({}),
    transactions$: observable({}),
  };
});

type Rows = Observable<Record<string, Record<string, unknown>>>;
const { wallets$, transactions$ } = jest.requireMock(
  '@/lib/store',
) as {
  wallets$: Rows;
  transactions$: Rows;
};

const cash = financeWallet({
  id: 'cash',
  name: 'Cash',
  type: 'cash',
  balanceConfirmedAt: '2026-09-04T02:00:00.000Z',
});
const noLink = {
  notificationPackage: null,
  notificationAppLabel: null,
  notificationAccountHint: null,
};

async function renderFixIt() {
  await render(
    <>
      <WalletHero
        wallet={cash}
        balanceMinor={decimalToMinor('63.60')}
        link={noLink}
        openBalance
      />
      <SheetHost />
    </>,
  );
}

describe('WalletHero balance correction', () => {
  afterEach(
    async () =>
      await act(() => {
        dismissSheet();
        dismissToast();
      }),
  );

  it('opens the balance sheet for Fix it, says saving adds a correction, and previews it', async () => {
    await renderFixIt();
    expect(screen.getByText('Edit Amount')).toBeTruthy();
    expect(
      screen.getByText(
        'Adds a balance correction transaction for the difference.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText('Balance not right?')).toBeNull();
    await fireEvent.changeText(
      screen.getByTestId('wallet.balance-sheet.input'),
      '60',
    );
  });

  it('writes one correction with Undo, and Undo removes it', async () => {
    const toast = await (await renderHook(() => useToast())).result;
    await renderFixIt();
    await fireEvent.changeText(
      screen.getByTestId('wallet.balance-sheet.input'),
      '60',
    );
    await act(async () => {
      await fireEvent.press(
        screen.getByTestId('wallet.balance-sheet.save'),
      );
    });

    expect(transactions$['correction-1'].peek()).toMatchObject({
      wallet_id: 'cash',
      type: 'expense',
      amount: '3.60',
      description: 'Balance correction',
      analysis_excluded: true,
      metadata: { kind: 'balance_correction', source: 'manual' },
      deleted: false,
    });
    expect(toast.current?.text).toBe('Correction −RM3.60 added');
    expect(wallets$.cash.balance_confirmed_at.peek()).not.toBe(
      '2026-09-04T02:00:00.000Z',
    );

    await act(() => undoToast());

    await waitFor(() =>
      expect(transactions$['correction-1'].deleted.peek()).toBe(true),
    );
    expect(wallets$.cash.balance_confirmed_at.peek()).toBe(
      '2026-09-04T02:00:00.000Z',
    );
  });
});

function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(
    (v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    },
  );
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

describe('WalletHero text on its band', () => {
  it.each(
    WALLET_COLOURS.map((colour) => [colour.label, colour] as const),
  )(
    'reads at 4.5:1 or more on a %s wallet in light and dark',
    async (_label, colour) => {
      await render(
        <WalletHero
          wallet={{ ...cash, cardStyleId: colour.id }}
          balanceMinor={decimalToMinor('63.60')}
          link={noLink}
          openBalance={false}
        />,
      );
      const role = (
        screen.getByTestId('wallet.name').props.className as string
      ).replace('text-', '') as ColorRole;
      for (const palette of [lightColors, darkColors]) {
        expect(
          contrast(palette[role], palette[colour.tint]),
        ).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});
