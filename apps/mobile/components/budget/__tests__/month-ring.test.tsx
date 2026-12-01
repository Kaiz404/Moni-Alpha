import type { MinorAmount } from '@repo/types';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ScrollView, View } from 'react-native';
import { State } from 'react-native-gesture-handler';
import {
  fireGestureHandler,
  getByGestureTestId,
} from 'react-native-gesture-handler/jest-utils';

import {
  MonthRing,
  RingBlur,
  shareOf,
  SpentCentre,
  useRingBlur,
  type RingSlice,
} from '@/components/budget/month-ring';
import { scrubStep } from '@/lib/haptics';

jest.mock('@/lib/haptics', () => ({ scrubStep: jest.fn() }));
jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
}));

const slice = (name: string, ringgit: number, color: string | null = '#FB7F77'): RingSlice => ({
  categoryId: name.toLowerCase(),
  name,
  icon: 'car',
  color,
  amountMinor: Math.round(ringgit * 100) as MinorAmount,
});

const seed = [
  slice('Transportation', 140),
  slice('Food & Dining', 349.8),
  slice('Groceries', 235.3),
  slice('Shopping', 149.3),
  slice('Housing', 96.5),
  slice('Gifts', 45),
  slice('Healthcare', 40.5),
  slice('Entertainment', 38),
  slice('Subscriptions', 21.8),
];

function renderRing({
  slices = seed,
  total = 111620,
  budget = 180000,
  month = '2026-10',
}: {
  slices?: RingSlice[];
  total?: number;
  budget?: number | null;
  month?: string;
} = {}) {
  return (
    <MonthRing
      testID="budget.spend-ring"
      slices={slices}
      wholeMinor={budget}
      currency="MYR"
      month={month}
      of="spending"
      size={196}
      tone="field"
      centre={
        <SpentCentre
          totalMinor={total as MinorAmount}
          budgetMinor={budget as MinorAmount | null}
          currency="MYR"
          monthName="October"
        />
      }
    />
  );
}

const activate = (id: string) =>
  fireEvent(screen.getByTestId(id), 'accessibilityAction', {
    nativeEvent: { actionName: 'activate' },
  });

const tapAt = (x: number, y: number) =>
  act(async () => {
    fireGestureHandler(getByGestureTestId('budget.spend-ring.tap'), [
      { state: State.BEGAN, x, y },
      { state: State.ACTIVE, x, y },
      { state: State.END, x, y },
    ]);
  });

describe('MonthRing', () => {
  beforeEach(() => jest.mocked(scrubStep).mockClear());

  it('leads with the month total and the budget', () => {
    render(renderRing());
    expect(screen.getByText('Spent in October')).toBeTruthy();
    expect(screen.getByTestId('budget.spend-ring.total')).toHaveTextContent('RM1,116.20');
    expect(screen.getByText('of RM1,800')).toBeTruthy();
    expect(screen.getByLabelText('Spent in October, RM1,116.20 of RM1,800')).toBeTruthy();
  });

  it('says spent with no budget', () => {
    render(renderRing({ budget: null }));
    expect(screen.getByText('spent')).toBeTruthy();
    expect(screen.queryByText(/^of /)).toBeNull();
  });

  it('says what is over, in the words of the rule, with the arcs still drawn', () => {
    render(renderRing({ total: 191620 }));
    expect(screen.getByTestId('budget.spend-ring.total')).toHaveTextContent('RM1,916.20');
    expect(screen.getByText('RM116 over')).toBeTruthy();
    expect(screen.queryByText('of RM1,800')).toBeNull();
    expect(screen.getByTestId('budget.slice.food-dining')).toBeTruthy();
  });

  it('shows RM0 on an empty ring, with nothing to tap', async () => {
    render(renderRing({ slices: [], total: 0 }));
    expect(screen.getByTestId('budget.spend-ring.total')).toHaveTextContent('RM0');
    expect(screen.queryByTestId(/^budget\.slice\./)).toBeNull();
    await tapAt(98, 14);
    expect(scrubStep).not.toHaveBeenCalled();
  });

  it('reads an arc in the middle, then goes back to the total when it is tapped again', () => {
    render(renderRing());
    activate('budget.slice.food-dining');
    expect(screen.getByTestId('budget.spend-ring.selected')).toHaveTextContent(
      'Food & DiningRM349.8031% of spending',
    );
    expect(screen.queryByTestId('budget.spend-ring.total')).toBeNull();
    expect(scrubStep).toHaveBeenCalledTimes(1);

    activate('budget.slice.food-dining');
    expect(screen.getByTestId('budget.spend-ring.total')).toHaveTextContent('RM1,116.20');
    expect(scrubStep).toHaveBeenCalledTimes(2);
  });

  it('hits an arc anywhere along it, the middle goes back, and a miss does nothing', async () => {
    render(renderRing());
    // The biggest arc starts at 12 o'clock and runs past 1 o'clock, well off its bubble's centre.
    const angle = Math.PI / 9;
    const onBiggest = [98 + 84 * Math.sin(angle), 98 - 84 * Math.cos(angle)] as const;
    await tapAt(...onBiggest);
    expect(screen.getByTestId('budget.spend-ring.selected')).toHaveTextContent('Food & DiningRM349.8031% of spending');

    await tapAt(0, 0);
    expect(screen.getByTestId('budget.spend-ring.selected')).toHaveTextContent('Food & DiningRM349.8031% of spending');
    expect(scrubStep).toHaveBeenCalledTimes(1);

    await tapAt(98, 98);
    expect(screen.getByTestId('budget.spend-ring.total')).toBeTruthy();
    expect(scrubStep).toHaveBeenCalledTimes(2);

    await tapAt(98, 98);
    expect(scrubStep).toHaveBeenCalledTimes(2);
  });

  it('folds the smallest categories into Other past eight, and says how many', () => {
    render(renderRing());
    expect(screen.queryByTestId('budget.slice.entertainment')).toBeNull();
    expect(screen.queryByTestId('budget.slice.subscriptions')).toBeNull();
    expect(screen.getByLabelText('Other, Entertainment, Subscriptions, RM59.80, 5% of spending')).toBeTruthy();

    activate('budget.slice.other');
    expect(screen.getByTestId('budget.spend-ring.selected')).toHaveTextContent(
      'OtherRM59.802 categories, 5%',
    );
  });

  it('labels spending with no category', () => {
    render(
      renderRing({
        slices: [{ ...slice('No category', 20, null), categoryId: null, icon: null }],
        total: 2000,
      }),
    );
    expect(screen.getByLabelText('No category, RM20.00, 100% of spending')).toBeTruthy();
  });

  it('goes back to the total when the month changes', () => {
    const { rerender } = render(renderRing());
    activate('budget.slice.food-dining');
    rerender(renderRing({ month: '2026-09', slices: [slice('Food & Dining', 10)], total: 1000 }));
    expect(screen.getByTestId('budget.spend-ring.total')).toHaveTextContent('RM10.00');
    expect(screen.queryByTestId('budget.spend-ring.selected')).toBeNull();
  });

  it('drops an arc from the touch and screen reader tree as soon as its month is gone', () => {
    const { rerender } = render(renderRing());
    expect(screen.getByTestId('budget.slice.housing')).toBeTruthy();
    rerender(renderRing({ month: '2026-09', slices: [slice('Transportation', 140)], total: 14000 }));
    expect(screen.queryByTestId('budget.slice.housing')).toBeNull();
    expect(screen.getByTestId('budget.slice.transportation')).toBeTruthy();
  });

  it('reads budgets in whole ringgit as a share of the budgets', () => {
    render(
      <MonthRing
        testID="budget.edit.ring"
        slices={[slice('Food & Dining', 600), slice('Transportation', 200)]}
        wholeMinor={180000}
        currency="MYR"
        month="2026-10"
        of="budgets"
        wholeAmounts
        size={216}
        tone="card"
        centre={null}
      />,
    );
    activate('budget.slice.food-dining');
    expect(screen.getByTestId('budget.edit.ring.selected')).toHaveTextContent(
      'Food & DiningRM60075% of budgets',
    );
  });
});

function BlurPage({ onBlur }: { onBlur?: (blur: () => void) => void }) {
  const ringBlur = useRingBlur();
  onBlur?.(ringBlur.blur);
  return (
    <RingBlur.Provider value={ringBlur.scope}>
      <ScrollView testID="page" {...ringBlur.pageProps}>
        {renderRing()}
        <View testID="elsewhere" />
      </ScrollView>
    </RingBlur.Provider>
  );
}

const touch = (id: string) => fireEvent(screen.getByTestId(id), 'touchStart', {});

describe('MonthRing on a page', () => {
  const picked = () => screen.queryByTestId('budget.spend-ring.selected');

  it('keeps the pick while the ring is touched, and moves it to another arc', () => {
    render(<BlurPage />);
    activate('budget.slice.food-dining');
    touch('budget.spend-ring');
    touch('page');
    expect(picked()).toHaveTextContent('Food & DiningRM349.8031% of spending');
    activate('budget.slice.groceries');
    expect(picked()).toHaveTextContent('GroceriesRM235.3021% of spending');
  });

  it('goes back to the total on a touch anywhere else', () => {
    render(<BlurPage />);
    activate('budget.slice.food-dining');
    touch('page');
    expect(picked()).toBeNull();
    expect(screen.getByTestId('budget.spend-ring.total')).toHaveTextContent('RM1,116.20');
  });

  it('goes back to the total when the page scrolls, even from a drag that began on the ring', () => {
    render(<BlurPage />);
    activate('budget.slice.food-dining');
    touch('budget.spend-ring');
    touch('page');
    fireEvent(screen.getByTestId('page'), 'scrollBeginDrag', {});
    expect(picked()).toBeNull();
  });

  it('goes back to the total when the screen loses focus', () => {
    let blur = () => {};
    render(<BlurPage onBlur={(next) => (blur = next)} />);
    activate('budget.slice.food-dining');
    act(() => blur());
    expect(picked()).toBeNull();
  });
});

describe('shareOf', () => {
  it.each([
    [1, '100% of spending'],
    [0.313, '31% of spending'],
    [0.002, 'Under 1% of spending'],
    [0.996, 'Over 99% of spending'],
  ])('%s reads %s', (share, words) => {
    expect(shareOf(share, 'spending')).toBe(words);
  });
});
