import { act, render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import * as Reanimated from 'react-native-reanimated';

import { RiseIn, RiseInGroup } from '@/components/ui/rise-in';

const FROZEN = { opacity: 0, transform: [{ translateY: 8 }] };

const list = (ids: string[]) => (
  <RiseInGroup>
    {ids.map((id, index) => (
      <RiseIn
        key={id}
        index={index}
      >
        <Text>{id}</Text>
      </RiseIn>
    ))}
  </RiseInGroup>
);

/** The style React renders on the row's own wrapper. */
function rowStyle(id: string) {
  let node = screen.getByText(id).parent;
  while (node) {
    const style = StyleSheet.flatten(node.props.style);
    if (typeof node.type === 'string' && style?.opacity !== undefined)
      return style;
    node = node.parent;
  }
  return { opacity: 1 };
}

const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));

describe('RiseIn when the animation never progresses', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest
      .spyOn(Reanimated, 'useAnimatedStyle')
      .mockReturnValue(FROZEN);
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('ends every row visible and in place, and a re-render keeps it so', async () => {
    await render(list(['a', 'b', 'c']));
    expect(rowStyle('a')).toMatchObject(FROZEN);
    await wait(1000);
    for (const id of ['a', 'b', 'c'])
      expect(rowStyle(id)).toEqual({ opacity: 1 });
    await screen.rerender(list(['a', 'b', 'c']));
    for (const id of ['a', 'b', 'c'])
      expect(rowStyle(id)).toEqual({ opacity: 1 });
  });

  it('ends a late row visible, and rows it re-indexes stay visible', async () => {
    await render(list(['a', 'b']));
    await wait(1000);
    await screen.rerender(list(['new', 'a', 'b']));
    expect(rowStyle('new').opacity).toBe(0);
    for (const id of ['a', 'b'])
      expect(rowStyle(id)).toEqual({ opacity: 1 });
    await wait(1000);
    expect(rowStyle('new')).toEqual({ opacity: 1 });
  });

  it('ends visible when re-indexed during the entrance, without starting over', async () => {
    await render(list(['a', 'b']));
    await wait(500);
    await screen.rerender(list(['new', 'a', 'b']));
    await wait(200);
    for (const id of ['a', 'b'])
      expect(rowStyle(id)).toEqual({ opacity: 1 });
  });

  it('keeps the row mounted when the entrance ends', async () => {
    await render(list(['a']));
    const before = screen.getByText('a');
    await wait(1000);
    expect(screen.getByText('a')).toBe(before);
  });

  it('is visible at once under Reduce Motion', async () => {
    jest.spyOn(Reanimated, 'useReducedMotion').mockReturnValue(true);
    await render(list(['a', 'b']));
    for (const id of ['a', 'b'])
      expect(rowStyle(id)).toEqual({ opacity: 1 });
    await wait(1000);
    await screen.rerender(list(['new', 'a', 'b']));
    expect(rowStyle('new')).toEqual({ opacity: 1 });
  });
});
