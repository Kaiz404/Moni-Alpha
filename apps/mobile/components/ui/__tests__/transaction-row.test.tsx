import type { MinorAmount } from '@repo/types';
import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import { Dimensions } from 'react-native';

import { TransactionRow } from '@/components/ui/transaction-row';
import { holdCommit } from '@/lib/haptics';
import { tid } from '@/lib/test-ids';
import type { TransactionRowData } from '@/lib/transactions/row';

jest.mock('@/lib/haptics', () => ({ holdCommit: jest.fn() }));
jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
}));

const grab: TransactionRowData = {
  id: 'grab',
  kind: 'expense',
  title: 'GRAB*FOOD',
  date: new Date(2026, 9, 14, 12, 41).toISOString(),
  amountMinor: 4590 as MinorAmount,
  billMinor: null,
  currency: 'MYR',
  icon: 'food',
  color: '#F1A399',
  category: 'Food & Dining',
  wallet: 'Maybank',
  toWallet: null,
  autoAdded: false,
  debt: false,
};
const now = new Date(2026, 9, 14, 14, 6);

describe('TransactionRow', () => {
  it('shows an expense with a U+2212 minus and the day-grouped meta', async () => {
    const onPress = jest.fn();
    await render(
      <TransactionRow
        testID={tid('activity', 'row', 'grab')}
        row={grab}
        metaLead="category"
        onPress={onPress}
        now={now}
      />,
    );
    expect(screen.getByText('−RM45.90')).toBeTruthy();
    expect(screen.getByText('Food & Dining, Maybank')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('activity.row.grab'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows a split bill as my share, with the whole bill under it (#241)', async () => {
    await render(
      <TransactionRow
        testID={tid('activity', 'row', 'grab')}
        row={{
          ...grab,
          amountMinor: 418 as MinorAmount,
          billMinor: 1250 as MinorAmount,
        }}
        metaLead="category"
        onPress={() => {}}
        now={now}
      />,
    );
    expect(screen.getByText('−RM4.18')).toBeTruthy();
    expect(screen.getByText('of RM12.50')).toBeTruthy();
    expect(
      screen.getByTestId('activity.row.grab').props
        .accessibilityLabel,
    ).toBe('GRAB*FOOD, Food & Dining, Maybank, −RM4.18, of RM12.50');
  });

  it('shows a repayment with its wallet and no "No category" (#239)', async () => {
    await render(
      <TransactionRow
        testID={tid('activity', 'row', 'grab')}
        row={{
          ...grab,
          title: 'Repayment to Mei',
          category: null,
          wallet: 'Cash',
          debt: true,
        }}
        metaLead="category"
        onPress={() => {}}
        now={now}
      />,
    );
    expect(screen.getByText('Cash')).toBeTruthy();
    expect(screen.queryByText(/No category/)).toBeNull();
  });

  it('shows a transfer as two wallet names around an arrow icon, read as "to"', async () => {
    await render(
      <TransactionRow
        testID={tid('activity', 'row', 'reload')}
        row={{
          id: 'reload',
          kind: 'transfer',
          title: 'Reload',
          date: grab.date,
          amountMinor: 5000 as MinorAmount,
          currency: 'MYR',
          icon: 'swap-horizontal',
          color: null,
          category: null,
          wallet: 'Maybank',
          toWallet: "Touch 'n Go",
          autoAdded: false,
        }}
        metaLead="category"
        onPress={() => {}}
        now={now}
      />,
    );
    expect(screen.getByText('Maybank')).toBeTruthy();
    expect(screen.getByText("Touch 'n Go")).toBeTruthy();
    expect(screen.queryByText(/→/)).toBeNull();
    expect(screen.getByTestId('activity.row.reload')).toHaveProp(
      'accessibilityLabel',
      "Reload, Maybank to Touch 'n Go, RM50.00",
    );
  });

  it('leads an auto-added row with the Auto pill and dates it outside day groups', async () => {
    await render(
      <TransactionRow
        testID={tid('home', 'recent', 'row', 'grab')}
        row={{ ...grab, autoAdded: true }}
        metaLead="date"
        onPress={() => {}}
        now={now}
      />,
    );
    expect(screen.getByText('Auto')).toBeTruthy();
    expect(screen.getByText('Today, Maybank')).toBeTruthy();
  });

  it('shows a pending capture unsigned with To review and no wallet yet', async () => {
    await render(
      <TransactionRow
        testID={tid('activity', 'row', 'parking')}
        row={{
          kind: 'pending',
          title: 'Parking KLCC',
          date: grab.date,
          amountMinor: 600 as MinorAmount,
          currency: 'MYR',
          icon: 'car',
          color: null,
          category: 'Transport',
          wallet: null,
        }}
        metaLead="date"
        onPress={() => {}}
        now={now}
      />,
    );
    expect(screen.getByText('RM6.00')).toBeTruthy();
    expect(screen.getByText('To review')).toBeTruthy();
    expect(screen.getByText('Today, no wallet yet')).toBeTruthy();
  });
});

describe('TransactionRow pills', () => {
  it.each<[string, Partial<TransactionRowData>]>([
    [
      'To review',
      {
        kind: 'pending',
        category: 'Food & Dining',
        wallet: 'Maybank',
      },
    ],
    ['Auto', { autoAdded: true }],
  ])(
    'keeps %s on one line and leaves the shrinking to the meta',
    async (label, over) => {
      await render(
        <TransactionRow
          testID={tid('activity', 'row', 'grab')}
          row={
            {
              ...grab,
              title: 'Restoran Nasi Kandar Ali',
              ...over,
            } as TransactionRowData
          }
          metaLead="date"
          onPress={() => {}}
          now={now}
        />,
      );
      expect(screen.getByText(label).props.numberOfLines).toBe(1);
      expect(
        screen.getByText('Today, Maybank').props.className,
      ).toContain('flex-shrink');
      expect(screen.getByText(label).props.className).not.toContain(
        'flex-shrink',
      );
    },
  );
});

describe('TransactionRow at large text sizes', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each([
    [1, 1],
    [1.3, 2],
  ])(
    'at font scale %s gives the name and its details %s lines each',
    async (fontScale, lines) => {
      jest
        .spyOn(Dimensions, 'get')
        .mockReturnValue({
          width: 411,
          height: 914,
          scale: 2.625,
          fontScale,
        });
      await render(
        <TransactionRow
          testID={tid('activity', 'row', 'grab')}
          row={{ ...grab, wallet: 'Maybank Savings' }}
          metaLead="category"
          onPress={() => {}}
          now={now}
        />,
      );
      expect(screen.getByText('GRAB*FOOD').props.numberOfLines).toBe(
        lines,
      );
      expect(
        screen.getByText('Food & Dining, Maybank Savings').props
          .numberOfLines,
      ).toBe(lines);
    },
  );
});

describe('TransactionRow hold', () => {
  const touch = (pageX: number) => ({
    nativeEvent: { pageX, pageY: 300 },
  });

  async function renderHoldable() {
    const onPress = jest.fn();
    await render(
      <TransactionRow
        testID={tid('activity', 'row', 'grab')}
        row={grab}
        metaLead="category"
        onPress={onPress}
        onHold={() => {}}
        now={now}
      />,
    );
    return { onPress, row: screen.getByTestId('activity.row.grab') };
  }

  beforeEach(() => {
    jest.useFakeTimers();
    jest.mocked(holdCommit).mockClear();
  });
  afterEach(() => jest.useRealTimers());

  it('offers Quick actions to the screen reader', async () => {
    const { row } = await renderHoldable();
    expect(row.props.accessibilityActions).toEqual([
      { name: 'quickActions', label: 'Quick actions' },
    ]);
  });

  it('opens the detail on a release inside 250 ms', async () => {
    const { onPress, row } = await renderHoldable();
    await fireEvent(row, 'pressIn', touch(100));
    jest.advanceTimersByTime(120);
    await fireEvent.press(row);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('opens nothing on a release after the bloom starts', async () => {
    const { onPress, row } = await renderHoldable();
    await fireEvent(row, 'pressIn', touch(100));
    jest.advanceTimersByTime(300);
    await fireEvent.press(row);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('cancels the hold when the finger drifts past 10 px', async () => {
    const { onPress, row } = await renderHoldable();
    await fireEvent(row, 'pressIn', touch(100));
    await fireEvent(row, 'touchMove', touch(112));
    await fireEvent(row, 'longPress');
    await fireEvent.press(row);
    expect(holdCommit).not.toHaveBeenCalled();
    expect(onPress).not.toHaveBeenCalled();
  });

  it('commits with the Confirm haptic at 500 ms', async () => {
    const { row } = await renderHoldable();
    await fireEvent(row, 'pressIn', touch(100));
    await fireEvent(row, 'longPress');
    expect(holdCommit).toHaveBeenCalledTimes(1);
  });
});
