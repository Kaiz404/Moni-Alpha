import type { MinorAmount } from '@repo/types';
import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import { ScrollView, View } from 'react-native';

import {
  CategoryRing,
  shareOf,
  SpentCentre,
  type RingSlice,
} from '@/components/budget/category-ring';
import { finger } from '@/components/charts/__tests__/scrub-fixture';
import { PickBlur, usePickBlur } from '@/components/charts/held-pick';
import { chartStep } from '@/lib/haptics';

jest.mock('@/lib/haptics', () => ({ chartStep: jest.fn() }));
let leave = () => {};
jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => () => void) => {
    leave = () => effect()();
  },
}));
jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
}));

const slice = (
  name: string,
  ringgit: number,
  color: string | null = '#FB7F77',
): RingSlice => ({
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
    <CategoryRing
      testID="budget.spend-ring"
      slices={slices}
      currency="MYR"
      month={month}
      of="spending"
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

const tapAt = async (x: number, y: number) => {
  const ring = finger('budget.spend-ring');
  await ring.down(x, y);
  await ring.up(x, y);
};

/** A finger that lands on the first point and drags round the ring through the rest. */
const slideThrough = async (points: (readonly [number, number])[]) => {
  const ring = finger('budget.spend-ring');
  await ring.down(...points[0]!);
  await ring.drag(...points[0]!);
  for (const point of points.slice(1)) await ring.move(...point);
  await ring.up(...points.at(-1)!);
};

/** A point on the ring `degrees` clockwise from 12 o'clock. */
const onRing = (degrees: number) => {
  const angle = (degrees * Math.PI) / 180;
  return [142 + 124 * Math.sin(angle), 142 - 124 * Math.cos(angle)] as const;
};

describe('CategoryRing', () => {
  beforeEach(() => jest.mocked(chartStep).mockClear());

  it('leads with the month total and the budget', async () => {
    await render(renderRing());
    expect(
      screen.getByTestId('budget.spend-ring.total'),
    ).toHaveTextContent('RM1,116.20');
    expect(screen.getByText('of RM1,800.00')).toBeTruthy();
    expect(
      screen.getByLabelText(
        'Spent in October, RM1,116.20 of RM1,800.00',
      ),
    ).toBeTruthy();
  });

  it('says spent with no budget', async () => {
    await render(renderRing({ budget: null }));
    expect(screen.getByText('spent')).toBeTruthy();
    expect(screen.queryByText(/^of /)).toBeNull();
  });

  it('says what is over, in the words of the rule, with the arcs still drawn', async () => {
    await render(renderRing({ total: 191620 }));
    expect(
      screen.getByTestId('budget.spend-ring.total'),
    ).toHaveTextContent('RM1,916.20');
    expect(screen.getByText('RM116.20 over')).toBeTruthy();
    expect(screen.queryByText('of RM1,800.00')).toBeNull();
    expect(
      screen.getByTestId('budget.slice.food-dining'),
    ).toBeTruthy();
  });

  it('shows RM0 on an empty ring, with nothing to tap', async () => {
    await render(renderRing({ slices: [], total: 0 }));
    expect(
      screen.getByTestId('budget.spend-ring.total'),
    ).toHaveTextContent('RM0');
    expect(screen.queryByTestId(/^budget\.slice\./)).toBeNull();
    await tapAt(142, 18);
    expect(chartStep).not.toHaveBeenCalled();
  });

  it('reads an arc in the middle, then goes back to the total when it is tapped again', async () => {
    await render(renderRing());
    await activate('budget.slice.food-dining');
    expect(
      screen.getByTestId('budget.spend-ring.selected'),
    ).toHaveTextContent('RM349.80Food & Dining31% of spending');
    expect(
      screen.queryByTestId('budget.spend-ring.total'),
    ).toBeNull();
    expect(chartStep).toHaveBeenCalledTimes(1);

    await activate('budget.slice.food-dining');
    expect(
      screen.getByTestId('budget.spend-ring.total'),
    ).toHaveTextContent('RM1,116.20');
    expect(chartStep).toHaveBeenCalledTimes(2);
  });

  it('hits an arc anywhere along it, and the middle or off the ring goes back with a soft tick', async () => {
    await render(renderRing());
    // The biggest arc starts near 12 o'clock, so 2 o'clock is on it, well off its icon's centre.
    await tapAt(...onRing(60));
    expect(
      screen.getByTestId('budget.spend-ring.selected'),
    ).toHaveTextContent('RM349.80Food & Dining31% of spending');

    await tapAt(142, 142);
    expect(
      screen.getByTestId('budget.spend-ring.total'),
    ).toBeTruthy();

    await tapAt(...onRing(60));
    await tapAt(0, 0);
    expect(
      screen.getByTestId('budget.spend-ring.total'),
    ).toBeTruthy();

    await tapAt(142, 142);
    expect(jest.mocked(chartStep).mock.calls).toEqual([[false], [true], [false], [true]]);
  });

  it('moves the pick as the finger slides round the ring, a tick each, and holds it after the lift', async () => {
    await render(renderRing());
    // Food & Dining runs from 12 o'clock to past 3, Groceries follows it.
    await slideThrough([onRing(60), onRing(70), onRing(150), onRing(150), [142, 142]]);
    expect(
      screen.getByTestId('budget.spend-ring.selected'),
    ).toHaveTextContent('RM235.30Groceries21% of spending');
    expect(jest.mocked(chartStep).mock.calls).toEqual([[false], [false]]);

    await tapAt(...onRing(150));
    expect(
      screen.getByTestId('budget.spend-ring.total'),
    ).toBeTruthy();
  });

  it('folds the smallest categories into Other past eight, and says how many', async () => {
    await render(renderRing());
    expect(
      screen.queryByTestId('budget.slice.entertainment'),
    ).toBeNull();
    expect(
      screen.queryByTestId('budget.slice.subscriptions'),
    ).toBeNull();
    expect(
      screen.getByLabelText(
        'Other, Entertainment, Subscriptions, RM59.80, 5% of spending',
      ),
    ).toBeTruthy();

    await activate('budget.slice.other');
    expect(
      screen.getByTestId('budget.spend-ring.selected'),
    ).toHaveTextContent('RM59.80Other2 categories, 5%');
  });

  it('labels spending with no category', async () => {
    await render(
      renderRing({
        slices: [
          {
            ...slice('No category', 20, null),
            categoryId: null,
            icon: null,
          },
        ],
        total: 2000,
      }),
    );
    expect(
      screen.getByLabelText('No category, RM20.00, 100% of spending'),
    ).toBeTruthy();
  });

  it('goes back to the total when the month changes', async () => {
    const { rerender } = await render(renderRing());
    await activate('budget.slice.food-dining');
    await rerender(
      renderRing({
        month: '2026-09',
        slices: [slice('Food & Dining', 10)],
        total: 1000,
      }),
    );
    expect(
      screen.getByTestId('budget.spend-ring.total'),
    ).toHaveTextContent('RM10.00');
    expect(
      screen.queryByTestId('budget.spend-ring.selected'),
    ).toBeNull();
  });

  it('drops an arc from the touch and screen reader tree as soon as its month is gone', async () => {
    const { rerender } = await render(renderRing());
    expect(screen.getByTestId('budget.slice.housing')).toBeTruthy();
    await rerender(
      renderRing({
        month: '2026-09',
        slices: [slice('Transportation', 140)],
        total: 14000,
      }),
    );
    expect(screen.queryByTestId('budget.slice.housing')).toBeNull();
    expect(
      screen.getByTestId('budget.slice.transportation'),
    ).toBeTruthy();
  });

  it('reads budgets in whole ringgit as a share of the budgets', async () => {
    await render(
      <CategoryRing
        testID="budget.edit.ring"
        slices={[
          slice('Food & Dining', 600),
          slice('Transportation', 200),
        ]}
        currency="MYR"
        month="2026-10"
        of="budgets"
        centre={null}
      />,
    );
    await activate('budget.slice.food-dining');
    expect(
      screen.getByTestId('budget.edit.ring.selected'),
    ).toHaveTextContent('RM600.00Food & Dining75% of budgets');
  });
});

function BlurPage() {
  const pickBlur = usePickBlur();
  return (
    <PickBlur.Provider value={pickBlur.scope}>
      <ScrollView
        testID="page"
        {...pickBlur.pageProps}
      >
        {renderRing()}
        <View testID="elsewhere" />
      </ScrollView>
    </PickBlur.Provider>
  );
}

const touch = (id: string) =>
  fireEvent(screen.getByTestId(id), 'touchStart', {});

describe('CategoryRing on a page', () => {
  const picked = () =>
    screen.queryByTestId('budget.spend-ring.selected');

  it('keeps the pick while the ring is touched, and moves it to another arc', async () => {
    await render(<BlurPage />);
    await activate('budget.slice.food-dining');
    await touch('budget.spend-ring');
    await touch('page');
    expect(picked()).toHaveTextContent(
      'RM349.80Food & Dining31% of spending',
    );
    await activate('budget.slice.groceries');
    expect(picked()).toHaveTextContent(
      'RM235.30Groceries21% of spending',
    );
  });

  it('goes back to the total on a touch anywhere else', async () => {
    await render(<BlurPage />);
    await activate('budget.slice.food-dining');
    await touch('page');
    expect(picked()).toBeNull();
    expect(
      screen.getByTestId('budget.spend-ring.total'),
    ).toHaveTextContent('RM1,116.20');
  });

  it('goes back to the total when the page scrolls, even from a drag that began on the ring', async () => {
    await render(<BlurPage />);
    await activate('budget.slice.food-dining');
    await touch('budget.spend-ring');
    await touch('page');
    await fireEvent(
      screen.getByTestId('page'),
      'scrollBeginDrag',
      {},
    );
    expect(picked()).toBeNull();
  });

  it('goes back to the total quietly when the screen loses focus', async () => {
    await render(<BlurPage />);
    await activate('budget.slice.food-dining');
    jest.mocked(chartStep).mockClear();
    await act(() => leave());
    expect(picked()).toBeNull();
    expect(chartStep).not.toHaveBeenCalled();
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
