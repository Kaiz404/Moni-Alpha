import 'react-native-gesture-handler/jestSetup';
import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import type { MinorAmount } from '@repo/types';

import { SheetHost } from '@/components/ui/sheet/sheet-host';
import { dismissSheet, openSheet } from '@/lib/sheet/sheet-store';

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({
    top: 48,
    bottom: 24,
    left: 0,
    right: 0,
  }),
}));
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual<object>('react-native-reanimated/mock'),
  useReducedMotion: () => false,
  useAnimatedKeyboard: () => ({
    height: { get: () => 0 },
    state: { get: () => 0 },
  }),
}));
jest.mock('@/lib/finance/main-currency', () => ({
  useMainCurrency: () => 'MYR',
}));

const rm = (ringgit: number) =>
  Math.round(ringgit * 100) as MinorAmount;
const tile = (
  id: string,
  name: string,
  spent: number,
  budget: number | null,
) => ({
  id,
  name,
  icon: null,
  color: null,
  custom: false,
  spentMinor: rm(spent),
  budgetMinor: budget === null ? null : rm(budget),
});

afterEach(async () => {
  await act(() => dismissSheet());
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
});

describe('SheetHost', () => {
  it('resolves a confirm sheet to true when its action is pressed', async () => {
    await render(<SheetHost />);
    let answer!: Promise<true | null>;
    await act(() => {
      answer = openSheet({
        kind: 'confirm',
        title: 'Delete Maybank?',
        confirmLabel: 'Delete',
        cancelLabel: 'Keep it',
        destructive: true,
      });
    });

    expect(screen.getByText('Delete Maybank?')).toBeTruthy();
    expect(screen.getByText('Keep it')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sheet.confirm'));

    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    await expect(answer).resolves.toBe(true);
  });

  it('resolves to null when the scrim is pressed', async () => {
    await render(<SheetHost />);
    let answer!: Promise<string | null>;
    await act(() => {
      answer = openSheet({ kind: 'currency', selected: 'MYR' });
    });

    await fireEvent.press(screen.getByTestId('sheet.scrim'));

    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    await expect(answer).resolves.toBeNull();
  });

  it('filters category tiles by search and resolves to the tapped tile', async () => {
    await render(<SheetHost />);
    let answer!: Promise<string | null>;
    await act(() => {
      answer = openSheet({
        kind: 'category',
        title: 'Choose category',
        currency: 'MYR',
        selectedId: null,
        categories: [
          tile('food', 'Food & Dining', 80, 100),
          tile('transport', 'Transport', 140, 120),
          tile('travel', 'Travel', 0, null),
        ],
      });
    });

    expect(screen.getByText('RM20.00 left')).toBeTruthy();
    await fireEvent.changeText(
      screen.getByTestId('sheet.search'),
      'Tra',
    );

    expect(screen.queryByText('Food & Dining')).toBeNull();
    expect(screen.getByText('RM20.00 over')).toBeTruthy();
    expect(screen.getByText('Nothing yet')).toBeTruthy();
    await fireEvent.press(
      screen.getByTestId('sheet.category.travel'),
    );

    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    await expect(answer).resolves.toBe('travel');
  });

  it('lists the suggested categories first, once each, marked with the sparkle, while nothing is picked', async () => {
    await render(<SheetHost />);
    let answer!: Promise<string | null>;
    await act(() => {
      answer = openSheet({
        kind: 'category',
        title: 'Choose category',
        currency: 'MYR',
        selectedId: null,
        suggestedIds: ['travel', 'gone', 'food'],
        categories: [
          tile('food', 'Food & Dining', 80, 100),
          tile('transport', 'Transport', 140, 120),
          tile('travel', 'Travel', 0, null),
        ],
      });
    });

    expect(screen.queryByText('Suggested')).toBeNull();
    expect(screen.queryByText('All categories')).toBeNull();
    expect(screen.getAllByText('Travel')).toHaveLength(1);
    expect(
      screen
        .getAllByRole('radio')
        .map((tile) => tile.props.accessibilityLabel),
    ).toEqual([
      'Travel, suggested, Nothing yet',
      'Food & Dining, suggested, RM20.00 left',
      'Transport, RM20.00 over',
    ]);
    expect(screen.getByTestId('sheet.suggested.travel')).toBeTruthy();
    expect(
      screen.queryByTestId('sheet.suggested.transport'),
    ).toBeNull();
    await fireEvent.press(
      screen.getByTestId('sheet.category.travel'),
    );

    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    await expect(answer).resolves.toBe('travel');
  });

  it('drops the suggestions once a category is picked or the user searches', async () => {
    await render(<SheetHost />);
    await act(() => {
      void openSheet({
        kind: 'category',
        title: 'Choose category',
        currency: 'MYR',
        selectedId: 'food',
        suggestedIds: ['travel'],
        categories: [
          tile('food', 'Food & Dining', 80, 100),
          tile('travel', 'Travel', 0, null),
        ],
      });
    });
    expect(
      screen
        .getAllByRole('radio')
        .map((tile) => tile.props.accessibilityLabel),
    ).toEqual(['Food & Dining, RM20.00 left', 'Travel, Nothing yet']);
    expect(screen.queryByTestId('sheet.suggested.travel')).toBeNull();

    await act(() => dismissSheet());
    await act(() => {
      void openSheet({
        kind: 'category',
        title: 'Choose category',
        currency: 'MYR',
        selectedId: null,
        suggestedIds: ['travel'],
        categories: [
          tile('food', 'Food & Dining', 80, 100),
          tile('travel', 'Travel', 0, null),
        ],
      });
    });
    expect(screen.getByTestId('sheet.suggested.travel')).toBeTruthy();
    await fireEvent.changeText(
      screen.getByTestId('sheet.search'),
      'Tra',
    );
    expect(screen.queryByTestId('sheet.suggested.travel')).toBeNull();
  });

  it('resolves a wallet sheet with no default to walletId null from its None row', async () => {
    await render(<SheetHost />);
    let answer!: Promise<{ walletId: string | null } | null>;
    await act(() => {
      answer = openSheet({
        kind: 'wallet',
        title: 'Default wallet',
        selectedId: 'w1',
        noneLabel: 'None',
        wallets: [
          {
            id: 'w1',
            name: 'Maybank',
            currency: 'MYR',
            type: 'bank',
            icon: null,
            color: null,
            cardStyleId: null,
          },
        ],
      });
    });

    await fireEvent.press(screen.getByTestId('sheet.option.none'));

    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    await expect(answer).resolves.toEqual({ walletId: null });
  });

  it('lists the four Activity types, marks the current one, and resolves to the tapped one', async () => {
    await render(<SheetHost />);
    let answer!: Promise<string | null>;
    await act(() => {
      answer = openSheet({
        kind: 'activityKind',
        selected: 'income',
      });
    });

    expect(
      screen
        .getAllByRole('radio')
        .map((row) => row.props.accessibilityLabel),
    ).toEqual(['All types', 'Expenses', 'Income', 'Transfers']);
    expect(screen.getByTestId('sheet.option.income')).toBeSelected();
    await fireEvent.press(
      screen.getByTestId('sheet.option.transfer'),
    );

    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    await expect(answer).resolves.toBe('transfer');
  });

  describe('the several-wallets sheet', () => {
    const wallet = (id: string, name: string) => ({
      id,
      name,
      currency: 'MYR',
      type: 'bank',
      icon: null,
      color: null,
      cardStyleId: null,
    });
    const open = async (selectedIds: string[]) => {
      let answer!: Promise<{ walletIds: string[] } | null>;
      await act(() => {
        answer = openSheet({
          kind: 'wallets',
          title: 'Show wallets',
          selectedIds,
          wallets: [
            wallet('w1', 'Maybank'),
            wallet('w2', 'TNG'),
            wallet('w3', 'Cash'),
          ],
        });
      });
      return () => answer;
    };
    const settled = () =>
      act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    it('opens with every wallet ticked when nothing is filtered, and applies a narrowed pick in list order', async () => {
      await render(<SheetHost />);
      const answer = await open([]);
      for (const id of ['w1', 'w2', 'w3'])
        expect(
          screen.getByTestId(`sheet.option.${id}`),
        ).toBeChecked();
      expect(
        screen.getByTestId('sheet.select-all'),
      ).toHaveTextContent('Clear');
      await fireEvent.press(screen.getByTestId('sheet.option.w2'));
      expect(
        screen.getByTestId('sheet.select-all'),
      ).toHaveTextContent('Select all');
      await fireEvent.press(screen.getByTestId('sheet.apply'));
      await settled();
      await expect(answer()).resolves.toEqual({
        walletIds: ['w1', 'w3'],
      });
    });

    it('clears every tick, blocks Apply with none, and reads Select all as no filter', async () => {
      await render(<SheetHost />);
      const answer = await open(['w1', 'w2']);
      expect(screen.getByTestId('sheet.option.w3')).not.toBeChecked();
      await fireEvent.press(screen.getByTestId('sheet.select-all'));
      expect(screen.getByTestId('sheet.option.w3')).toBeChecked();
      await fireEvent.press(screen.getByTestId('sheet.select-all'));
      for (const id of ['w1', 'w2', 'w3'])
        expect(
          screen.getByTestId(`sheet.option.${id}`),
        ).not.toBeChecked();
      expect(screen.getByTestId('sheet.apply')).toBeDisabled();
      await fireEvent.press(screen.getByTestId('sheet.select-all'));
      await fireEvent.press(screen.getByTestId('sheet.apply'));
      await settled();
      await expect(answer()).resolves.toEqual({ walletIds: [] });
    });

    it('changes nothing on Cancel', async () => {
      await render(<SheetHost />);
      const answer = await open(['w1']);
      await fireEvent.press(screen.getByTestId('sheet.option.w2'));
      await fireEvent.press(screen.getByTestId('sheet.cancel'));
      await settled();
      await expect(answer()).resolves.toBeNull();
    });
  });

  it('closes the category sheet before running a Not counted in budgets choice', async () => {
    await render(<SheetHost />);
    const onTransfer = jest.fn();
    let answer!: Promise<string | null>;
    await act(() => {
      answer = openSheet({
        kind: 'category',
        title: 'Choose category',
        currency: 'MYR',
        selectedId: null,
        categories: [tile('food', 'Food & Dining', 80, 100)],
        onTransfer,
      });
    });

    expect(screen.getByText('Not counted in budgets')).toBeTruthy();
    expect(screen.queryByText('Debt payment')).toBeNull();
    await fireEvent.press(
      screen.getByTestId('sheet.category.transfer'),
    );

    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    await expect(answer).resolves.toBeNull();
    expect(onTransfer).toHaveBeenCalledTimes(1);
  });

  it('shows each wallet balance and marks the suggested one', async () => {
    await render(<SheetHost />);
    await act(() => {
      void openSheet({
        kind: 'wallet',
        title: 'Which wallet?',
        selectedId: null,
        suggestedId: 'w2',
        wallets: [
          {
            id: 'w1',
            name: 'Maybank',
            currency: 'MYR',
            type: 'bank',
            icon: null,
            color: null,
            cardStyleId: null,
          },
          {
            id: 'w2',
            name: "Touch 'n Go",
            currency: 'MYR',
            type: 'ewallet',
            icon: null,
            color: null,
            cardStyleId: null,
          },
        ],
      });
    });

    expect(screen.getByText('RM0.00')).toBeTruthy();
    expect(screen.getByText('RM0.00, suggested')).toBeTruthy();
  });
});
