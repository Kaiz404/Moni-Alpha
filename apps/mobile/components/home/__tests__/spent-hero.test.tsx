import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';

import { finger } from '@/components/charts/__tests__/scrub-fixture';
import type { ThemeTokens } from '@/hooks/use-theme-tokens';
import { chartStep } from '@/lib/haptics';
import type { FinanceCategory } from '@repo/core';

import { SpentHero, spentHero } from '../spent-hero';

jest.mock('expo-router', () => ({
  useFocusEffect: () => undefined,
  useIsFocused: () => true,
}));
jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  withUniwind: <T,>(component: T) => component,
}));
jest.mock('@/lib/haptics', () => ({ chartStep: jest.fn() }));

const NAMES = ['Food', 'Fun', 'Pets', 'Travel', 'Home', 'Gifts', 'Books', 'Tax', 'Kids'];
const categoriesById: Record<string, FinanceCategory> = Object.fromEntries(
  NAMES.map((name) => [
    name,
    { id: name, name, icon: 'food', color: '#FF7F70' } as FinanceCategory,
  ]),
);
const tokens = { categoryOther: '#BBBBBB' } as ThemeTokens;
const HIDDEN = { includeHiddenElements: true };

/** `count` categories, Food first, spending 90.00, 80.00, 70.00 and so on. */
const heroOf = (count: number) =>
  spentHero(
    NAMES.slice(0, count).map((name, index) => ({
      categoryId: name,
      amountMinor: 9000 - index * 1000,
    })),
    categoriesById,
    tokens,
  );

const listed = () =>
  screen
    .queryAllByText(new RegExp(`^(${NAMES.join('|')}|Other)$`), HIDDEN)
    .map((node) => node.props.children as string);

describe('SpentHero', () => {
  it('lists the top three beside six rings, and the list opens every category', async () => {
    const onOpen = jest.fn();
    await render(
      <SpentHero
        hero={heroOf(6)}
        currency="MYR"
        period="today"
        onOpen={onOpen}
      />,
    );
    expect(listed()).toEqual(['Food', 'Fun', 'Pets']);
    expect(
      screen.getByLabelText(
        'RM390.00 spent today: Food RM90.00, Fun RM80.00, Pets RM70.00, Travel RM60.00, Home RM50.00, Gifts RM40.00',
      ),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'See every category' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('says the top five and Other from seven categories', async () => {
    await render(
      <SpentHero
        hero={heroOf(9)}
        currency="MYR"
        period="today"
      />,
    );
    expect(
      screen.getByLabelText(
        'RM450.00 spent today: Food RM90.00, Fun RM80.00, Pets RM70.00, Travel RM60.00, Home RM50.00, Other RM100.00',
      ),
    ).toBeTruthy();
  });

  it("stays a picture on today's summary, which has no card to open", async () => {
    await render(
      <SpentHero
        hero={heroOf(4)}
        currency="MYR"
        period="today"
      />,
    );
    expect(screen.queryByRole('button')).toBeNull();
    expect(listed()).toEqual(['Food', 'Fun', 'Pets']);
  });

  it('says nothing spent with RM0 and no list when nothing was spent', async () => {
    await render(
      <SpentHero
        hero={heroOf(0)}
        currency="MYR"
        period="today"
        onOpen={jest.fn()}
      />,
    );
    expect(screen.getByLabelText('Nothing spent today')).toBeTruthy();
    expect(screen.getByText('0', HIDDEN)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('reads the ring under the finger with a tick each, and keeps it after the finger lifts', async () => {
    (chartStep as jest.Mock).mockClear();
    await render(
      <SpentHero
        hero={heroOf(6)}
        currency="MYR"
        period="today"
      />,
    );
    const ring = finger('home.hero');
    // Six rings at 8 sit 69, 57, 45, 33, 21 and 9 from the middle of the 148 box; the fixture's y is 80.
    await ring.down(74 + 69);
    expect(screen.getAllByText('Food', HIDDEN)).toHaveLength(2);
    expect(screen.getByText('90', HIDDEN)).toBeTruthy();
    await ring.drag(74 + 57);
    await ring.move(74 + 21);
    expect(screen.getByText('Home', HIDDEN)).toBeTruthy();
    expect(screen.getByText('50', HIDDEN)).toBeTruthy();
    await ring.move(74 + 21);
    await ring.up(74 + 21);
    expect(screen.getByText('Home', HIDDEN)).toBeTruthy();
    expect(screen.getByText('50', HIDDEN)).toBeTruthy();
    expect(jest.mocked(chartStep).mock.calls).toEqual([[false], [false], [false]]);
  });

  it('slides onto the inner rings after a hold, and a tap on the picked ring goes back to Spent with a soft tick', async () => {
    (chartStep as jest.Mock).mockClear();
    await render(
      <SpentHero
        hero={heroOf(6)}
        currency="MYR"
        period="today"
      />,
    );
    const ring = finger('home.hero');
    await ring.down(74 + 45);
    await ring.hold(74 + 45);
    await ring.move(74 + 9);
    await ring.up(74 + 9);
    expect(screen.getByText('Gifts', HIDDEN)).toBeTruthy();
    expect(screen.getByText('40', HIDDEN)).toBeTruthy();
    await ring.down(74 + 9);
    await ring.up(74 + 9);
    expect(screen.getByText('Spent', HIDDEN)).toBeTruthy();
    expect(screen.getByText('390', HIDDEN)).toBeTruthy();
    expect(jest.mocked(chartStep).mock.calls).toEqual([[false], [false], [true]]);
  });

  it('goes back to Spent on a tap in the middle, and on a new period', async () => {
    const view = await render(
      <SpentHero
        hero={heroOf(1)}
        currency="MYR"
        period="today"
      />,
    );
    const ring = finger('home.hero');
    // One ring of 16 sits 65 from the middle.
    await ring.down(74 + 65);
    await ring.up(74 + 65);
    expect(screen.getAllByText('Food', HIDDEN)).toHaveLength(2);
    await ring.down(74);
    await ring.up(74);
    expect(screen.getByText('Spent', HIDDEN)).toBeTruthy();

    await ring.down(74 + 65);
    await ring.up(74 + 65);
    await view.rerender(
      <SpentHero
        hero={heroOf(1)}
        currency="MYR"
        period="this week"
      />,
    );
    expect(screen.getByText('Spent', HIDDEN)).toBeTruthy();
  });

  it('sets the cents small beside the whole amount', async () => {
    await render(
      <SpentHero
        hero={heroOf(1)}
        currency="MYR"
        period="today"
      />,
    );
    expect(screen.getByText('90', HIDDEN)).toBeTruthy();
    expect(screen.getByText('.00', HIDDEN)).toBeTruthy();
  });

  it('has no minor part for a currency with no decimals', async () => {
    await render(
      <SpentHero
        hero={heroOf(1)}
        currency="JPY"
        period="today"
      />,
    );
    expect(screen.getByLabelText(/^¥90 spent today/)).toBeTruthy();
    expect(screen.getByText('¥', HIDDEN)).toBeTruthy();
    expect(screen.queryByText(/^\./, HIDDEN)).toBeNull();
  });
});
