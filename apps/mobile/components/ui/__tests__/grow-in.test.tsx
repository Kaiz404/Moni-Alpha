import { act, render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import * as Reanimated from 'react-native-reanimated';

import { GrowIn } from '@/components/ui/grow-in';

const FROZEN = { height: 0, opacity: 0 };

const home = (shown: boolean) => (
  <GrowIn
    shown={shown}
    gap={12}
  >
    <Text>Bank alerts</Text>
  </GrowIn>
);

/** The style React renders on the card's outer wrapper. */
function cardStyle() {
  let node = screen.getByText('Bank alerts').parent;
  let outer = null;
  while (node) {
    if (typeof node.type === 'string' && StyleSheet.flatten(node.props.style)?.marginTop !== undefined)
      outer = StyleSheet.flatten(node.props.style);
    node = node.parent;
  }
  return outer;
}

const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));

describe('GrowIn when the animation never progresses (#275)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(Reanimated, 'useAnimatedStyle').mockReturnValue(FROZEN);
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('ends a card that arrives late at its own height and visible, never an empty gap', async () => {
    await render(home(false));
    expect(screen.toJSON()).toBeNull();
    await screen.rerender(home(true));
    expect(cardStyle()).toMatchObject(FROZEN);
    await wait(1000);
    expect(cardStyle()).toEqual({ marginTop: -12 });
  });

  it('gives the space back when the card goes', async () => {
    await render(home(true));
    await screen.rerender(home(false));
    expect(screen.getByText('Bank alerts')).toBeTruthy();
    await wait(1000);
    expect(screen.toJSON()).toBeNull();
  });

  it('is there at once when shown on the first draw', async () => {
    await render(home(true));
    expect(cardStyle()).toEqual({ marginTop: -12 });
  });

  it('comes and goes at once under Reduce Motion', async () => {
    jest.spyOn(Reanimated, 'useReducedMotion').mockReturnValue(true);
    await render(home(false));
    await screen.rerender(home(true));
    expect(cardStyle()).toEqual({ marginTop: -12 });
    await screen.rerender(home(false));
    expect(screen.toJSON()).toBeNull();
  });
});
