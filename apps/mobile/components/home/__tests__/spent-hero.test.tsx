import { fireEvent, render, screen } from '@testing-library/react-native';

import { SpentHero, type HeroPart } from '../spent-hero';

jest.mock('expo-router', () => ({ useFocusEffect: () => undefined, useIsFocused: () => true }));
jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  withUniwind: <T,>(component: T) => component,
}));

const part = (key: string, name: string, amountMinor: number): HeroPart =>
  ({ key, name, icon: 'food', color: '#FF7F70', mark: '#FF7F70', amountMinor }) as HeroPart;
const parts = [part('a', 'Food', 4000), part('b', 'Fun', 3000), part('c', 'Pets', 2000), part('other', 'Other', 1000)];

describe('SpentHero', () => {
  it('makes Other a button that says where it goes', () => {
    const onOther = jest.fn();
    render(<SpentHero parts={parts} totalMinor={10000} currency="MYR" period="today" onOther={onOther} />);
    fireEvent.press(screen.getByRole('button', { name: 'Other, RM10.00, see every category' }));
    expect(onOther).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText(/^RM100\.00 spent today: Food RM40\.00/)).toBeTruthy();
  });

  it("stays a picture on today's summary, which has no card to open", () => {
    render(<SpentHero parts={parts} totalMinor={10000} currency="MYR" period="today" />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
