import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import { createRef } from 'react';
import { AppState } from 'react-native';
import type { CurrencyCode, MinorAmount } from '@repo/types';

import {
  categoryLedger,
  createCalendar,
  type FinanceCategory,
  type FinanceTransaction,
} from '@repo/core';

import { finger } from '@/components/charts/__tests__/scrub-fixture';
import * as haptics from '@/lib/haptics';

import {
  CategorySpendCard,
  type CategorySpendHandle,
} from '../category-spend-card';

let mockBlur: () => void = () => undefined;
// Each test starts on the defaults instead of the picks an earlier test saved in the shared store.
jest.mock('@/lib/store/view-prefs', () => ({
  useViewPref: (key: keyof typeof import('@repo/types').VIEW_PREF_DEFAULTS) =>
    jest.requireActual('react').useState(jest.requireActual('@repo/types').VIEW_PREF_DEFAULTS[key]),
}));
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useFocusEffect: (effect: () => () => void) =>
      useEffect(() => {
        mockBlur = effect();
      }, [effect]),
  };
});
jest.mock('@/lib/haptics', () => ({
  scrubStep: jest.fn(),
  chartStep: jest.fn(),
}));

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
  withUniwind: <T,>(component: T) => component,
}));

const currency = 'MYR' as CurrencyCode;
const now = new Date('2026-10-14T04:00:00Z');

function category(id: string, name: string): FinanceCategory {
  return {
    id,
    name,
    icon: 'food',
    color: '#FF7F70',
  } as FinanceCategory;
}

const categories = Object.fromEntries(
  [
    'food:Food',
    'groceries:Groceries',
    'shopping:Shopping',
    'fun:Fun',
    'health:Health',
    'subs:Subscriptions',
    'pets:Pets',
    'gifts:Gifts',
  ].map((pair) => {
    const [id, name] = pair.split(':') as [string, string];
    return [id, category(id, name)];
  }),
);

function spend(
  day: string,
  amount: number,
  categoryId: string,
): FinanceTransaction {
  return {
    id: `${day}-${categoryId}`,
    type: 'expense',
    currency,
    amountMinor: amount as MinorAmount,
    transactionDate: `${day}T04:00:00Z`,
    analysisExcluded: false,
    debtActivityId: null,
    balanceCorrection: false,
    categoryId,
  } as FinanceTransaction;
}

function renderCard(
  transactions: FinanceTransaction[],
  ref = createRef<CategorySpendHandle>(),
) {
  const ledger = categoryLedger({
    now,
    transactions,
    currency,
    calendar: createCalendar('Asia/Kuala_Lumpur'),
    categoryIds: Object.keys(categories),
  });
  return render(
    <CategorySpendCard
      ref={ref}
      ledger={ledger}
      categoriesById={categories}
      currency={currency}
    />,
  );
}

describe('CategorySpendCard', () => {
  it('opens on the whole 7 days, narrows to a tapped bar, and the x goes back', async () => {
    await renderCard([
      spend('2026-10-10', 5820, 'groceries'),
      spend('2026-10-10', 2310, 'food'),
      spend('2026-10-14', 1000, 'food'),
    ]);
    expect(screen.getByText('Last 7 days')).toBeTruthy();
    expect(screen.getByText('RM91.30')).toBeTruthy();

    await fireEvent.press(
      screen.getByTestId('home.by-category.bar.2'),
    );
    expect(screen.getByText('Sat 10 Oct')).toBeTruthy();
    expect(screen.getByText('RM81.30')).toBeTruthy();
    expect(screen.getByText('72%')).toBeTruthy();

    await fireEvent.press(
      screen.getByTestId('home.by-category.clear'),
    );
    expect(screen.getByText('Last 7 days')).toBeTruthy();
    expect(screen.queryByTestId('home.by-category.clear')).toBeNull();
  });

  it('a second tap on the picked bar goes back to the whole period', async () => {
    await renderCard([spend('2026-10-10', 5820, 'groceries')]);
    await fireEvent.press(
      screen.getByTestId('home.by-category.bar.2'),
    );
    await fireEvent.press(
      screen.getByTestId('home.by-category.bar.2'),
    );
    expect(screen.getByText('Last 7 days')).toBeTruthy();
  });

  it('lists six categories whole, and past six the top five and Other, which opens in place', async () => {
    const eight = [
      'food',
      'groceries',
      'shopping',
      'fun',
      'health',
      'subs',
      'pets',
      'gifts',
    ].map((id, at) => spend('2026-10-13', 8000 - at * 500, id));
    await renderCard(eight);
    expect(screen.getByText('Other, 3 more')).toBeTruthy();
    expect(screen.queryByText('Gifts')).toBeNull();
    await fireEvent.press(
      screen.getByTestId('home.by-category.more'),
    );
    expect(screen.getByText('Gifts')).toBeTruthy();
    expect(screen.getByText('Show less')).toBeTruthy();
  });

  it('says Nothing spent for a picked day with nothing in it', async () => {
    await renderCard([spend('2026-10-10', 5820, 'groceries')]);
    await fireEvent.press(
      screen.getByTestId('home.by-category.bar.6'),
    );
    expect(screen.getByText('Today, Wed 14 Oct')).toBeTruthy();
    expect(screen.getByText('Nothing spent')).toBeTruthy();
  });

  describe('a drag', () => {
    // The plot is 314 wide: an axis of about 40, then seven slots of about 39.
    const slot = (bar: number) => 40 + 39 * bar + 20;
    const spends = [
      spend('2026-10-10', 5820, 'groceries'),
      spend('2026-10-13', 2310, 'food'),
    ];
    beforeEach(() => jest.clearAllMocks());

    it('moves the pick bar to bar with one tick a bar, and it outlasts the finger', async () => {
      let now = 1_000;
      const clock = jest
        .spyOn(Date, 'now')
        .mockImplementation(() => (now += 100));
      await renderCard(spends);
      const touch = finger('home.by-category');
      await touch.down(slot(2));
      expect(screen.getByText('Last 7 days')).toBeTruthy();
      await touch.drag(slot(2));
      expect(screen.getByText('Sat 10 Oct')).toBeTruthy();
      await touch.move(slot(2) + 4);
      await touch.move(slot(4));
      await touch.move(slot(5));
      expect(screen.getByText('Tue 13 Oct')).toBeTruthy();
      await touch.up(slot(5));
      expect(screen.getByText('Tue 13 Oct')).toBeTruthy();
      expect(haptics.chartStep).toHaveBeenCalledTimes(3);
      // A second drag that lands on the picked bar changes nothing, so it says nothing.
      const again = finger('home.by-category');
      await again.down(slot(5));
      await again.drag(slot(5));
      await again.up(slot(5));
      expect(haptics.chartStep).toHaveBeenCalledTimes(3);
      clock.mockRestore();
    });

    it('that turns out to be a scroll picks nothing', async () => {
      await renderCard(spends);
      const touch = finger('home.by-category');
      await touch.down(slot(2));
      await touch.scroll(slot(2));
      expect(screen.getByText('Last 7 days')).toBeTruthy();
      expect(haptics.chartStep).not.toHaveBeenCalled();
    });
  });

  describe('goes back to the whole period', () => {
    const picked = async () => {
      const ref = createRef<CategorySpendHandle>();
      await renderCard([spend('2026-10-10', 5820, 'groceries')], ref);
      await fireEvent.press(
        screen.getByTestId('home.by-category.bar.2'),
      );
      expect(screen.getByText('Sat 10 Oct')).toBeTruthy();
      return ref;
    };
    const whole = () =>
      expect(screen.getByText('Last 7 days')).toBeTruthy();

    it('when the page scrolls', async () => {
      const ref = await picked();
      await act(() => ref.current!.clear());
      whole();
    });
    it('when a finger lands elsewhere on the page, not when it lands on the card', async () => {
      const ref = await picked();
      await fireEvent(
        screen.getByLabelText('Spent by category'),
        'touchStart',
      );
      await act(() => ref.current!.touched());
      expect(screen.getByText('Sat 10 Oct')).toBeTruthy();
      await act(() => ref.current!.touched());
      whole();
    });
    it('when Home loses focus', async () => {
      await picked();
      await act(() => mockBlur());
      whole();
    });
    it('when the app goes to the background', async () => {
      const listen = jest.mocked(AppState.addEventListener);
      await picked();
      const onChange = listen.mock.calls.at(-1)![1] as (
        state: string,
      ) => void;
      await act(() => onChange('background'));
      whole();
    });
  });

  it("shows every category of the hero's period from its Other", async () => {
    const ref = createRef<CategorySpendHandle>();
    await renderCard(
      [
        'food',
        'groceries',
        'shopping',
        'fun',
        'health',
        'subs',
        'pets',
        'gifts',
      ].map((id, at) => spend('2026-10-14', 8000 - at * 500, id)),
      ref,
    );
    await fireEvent.press(
      screen.getByTestId('home.by-category.bar.2'),
    );
    await act(() => ref.current!.showAll('today'));
    expect(screen.getByTestId('home.by-category.bar.7')).toBeTruthy();
    expect(screen.queryByTestId('home.by-category.clear')).toBeNull();
    expect(screen.getByText('Gifts')).toBeTruthy();
    await fireEvent.press(
      screen.getByTestId('home.by-category.less'),
    );
    expect(screen.getByText('Other, 3 more')).toBeTruthy();
  });
});
