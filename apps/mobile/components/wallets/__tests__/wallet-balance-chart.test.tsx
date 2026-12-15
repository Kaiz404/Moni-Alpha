import { decimalToMinor } from '@repo/types';
import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';

import {
  expense,
  financeWallet,
} from '@/lib/wallets/__tests__/balance-fixture';
import { WalletBalanceChart } from '../wallet-balance-chart';

// Each test starts on the defaults instead of the picks an earlier test saved in the shared store.
jest.mock('@/lib/store/view-prefs', () => ({
  useViewPref: (key: keyof typeof import('@repo/types').VIEW_PREF_DEFAULTS) =>
    jest.requireActual('react').useState(jest.requireActual('@repo/types').VIEW_PREF_DEFAULTS[key]),
}));
jest.mock('@/lib/haptics', () => ({
  scrubStep: jest.fn(),
  chartStep: jest.fn(),
}));
jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
}));

const now = new Date(2026, 9, 14, 14, 6);
const on = (month: number, day: number) =>
  new Date(2026, month - 1, day, 12).toISOString();

async function chart() {
  await render(
    <WalletBalanceChart
      wallet={financeWallet({ createdAt: on(8, 1) })}
      color="#f7cf3a"
      balanceMinor={decimalToMinor('5000')}
      now={now}
      transactions={[
        expense('pay', on(10, 1), {
          type: 'income',
          amountMinor: decimalToMinor('4550'),
        }),
        expense('grab', on(10, 13), {
          amountMinor: decimalToMinor('45.90'),
        }),
        expense('tng', on(10, 12), {
          type: 'transfer',
          transferToWalletId: 'tng',
          amountMinor: decimalToMinor('100'),
        }),
        expense('fix', on(10, 5), {
          balanceCorrection: true,
          amountMinor: decimalToMinor('3'),
        }),
        expense('sept', on(9, 30)),
      ]}
    />,
  );
}

const figures = () =>
  ['in', 'out', 'moved'].map(
    (key) =>
      screen.getByTestId(`wallet.chart.${key}`).props
        .accessibilityLabel,
  );

const shown = () => ({
  window: screen.getByTestId('wallet.chart.window').props.children,
  earlier: !screen.getByTestId('wallet.chart.earlier').props
    .accessibilityState.disabled,
  later: !screen.getByTestId('wallet.chart.later').props
    .accessibilityState.disabled,
});

describe('WalletBalanceChart', () => {
  it('opens on this month: how far the balance moved since the 1st, and what went in, out, and between wallets', async () => {
    await chart();
    expect(shown()).toEqual({
      window: 'OCTOBER',
      earlier: true,
      later: false,
    });
    expect(
      screen.getByText('Up RM4,401.10 since 1 Oct'),
    ).toBeTruthy();
    expect(figures()).toEqual([
      'In RM4,550.00',
      'Out RM45.90',
      'Moved RM100.00',
    ]);
    expect(
      screen.getByTestId('wallet.chart.plot').props.accessibilityValue
        .text,
    ).toBe('Today, RM5,000.00');
  });

  it('steps back a month at a time to the month the wallet began, and forward again', async () => {
    await chart();
    await fireEvent.press(screen.getByTestId('wallet.chart.earlier'));
    expect(shown()).toEqual({
      window: 'SEPTEMBER',
      earlier: true,
      later: true,
    });
    expect(screen.getByText('Down RM100.00')).toBeTruthy();
    expect(figures()).toEqual([
      'In RM0.00',
      'Out RM100.00',
      'Moved RM0.00',
    ]);
    expect(
      screen.getByTestId('wallet.chart.plot').props
        .accessibilityLabel,
    ).toBe(
      'Maybank balance, 1 Sep to 30 Sep, from RM698.90 to RM598.90. The axis starts at RM500, not zero.',
    );

    await fireEvent.press(screen.getByTestId('wallet.chart.earlier'));
    expect(shown()).toEqual({
      window: 'AUGUST',
      earlier: false,
      later: true,
    });
    expect(screen.getByText('No change')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('wallet.chart.later'));
    await fireEvent.press(screen.getByTestId('wallet.chart.later'));
    expect(shown()).toEqual({
      window: 'OCTOBER',
      earlier: true,
      later: false,
    });
  });

  it('counts spending on the day a new wallet began, rather than saying nothing changed', async () => {
    await render(
      <WalletBalanceChart
        wallet={financeWallet({ createdAt: on(10, 14) })}
        color="#f7cf3a"
        balanceMinor={decimalToMinor('2269.80')}
        now={now}
        transactions={[
          expense('parking', on(10, 14), {
            amountMinor: decimalToMinor('12'),
          }),
        ]}
      />,
    );
    expect(
      screen.getByText('Down RM12.00 since 14 Oct'),
    ).toBeTruthy();
    expect(figures()).toEqual([
      'In RM0.00',
      'Out RM12.00',
      'Moved RM0.00',
    ]);
  });

  it('steps any range by its own length, starts a new range at today, and has no steps on All', async () => {
    await chart();
    await fireEvent.press(screen.getByTestId('wallet.chart.30d'));
    expect(shown()).toEqual({
      window: 'LAST 30 DAYS',
      earlier: true,
      later: false,
    });
    expect(
      screen.getByText('Up RM4,301.10 since 15 Sep'),
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('wallet.chart.earlier'));
    expect(shown().window).toBe('16 AUG TO 14 SEP');

    await fireEvent.press(screen.getByTestId('wallet.chart.7d'));
    expect(shown()).toEqual({
      window: 'LAST 7 DAYS',
      earlier: true,
      later: false,
    });

    await fireEvent.press(screen.getByTestId('wallet.chart.all'));
    expect(
      screen.getByTestId('wallet.chart.window').props.children,
    ).toBe('ALL TIME');
    expect(screen.queryByTestId('wallet.chart.earlier')).toBeNull();
  });
});
