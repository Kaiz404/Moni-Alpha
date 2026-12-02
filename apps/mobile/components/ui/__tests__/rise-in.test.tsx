import { act, render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import * as Reanimated from 'react-native-reanimated';

import { RiseIn, RiseInGroup } from '@/components/ui/rise-in';

const FROZEN = { opacity: 0, transform: [{ translateY: 8 }] };

const list = (ids: string[]) => (
  <RiseInGroup>
    {ids.map((id, index) => (
      <RiseIn key={id} index={index}>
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
    if (typeof node.type === 'string' && style?.opacity !== undefined) return style;
    node = node.parent;
  }
  return { opacity: 1 };
}

const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));

describe('RiseIn when the animation never progresses', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(Reanimated, 'useAnimatedStyle').mockReturnValue(FROZEN);
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('ends every row visible and in place, and a re-render keeps it so', () => {
    render(list(['a', 'b', 'c']));
    expect(rowStyle('a')).toMatchObject(FROZEN);
    wait(1000);
    for (const id of ['a', 'b', 'c']) expect(rowStyle(id)).toEqual({ opacity: 1 });
    screen.rerender(list(['a', 'b', 'c']));
    for (const id of ['a', 'b', 'c']) expect(rowStyle(id)).toEqual({ opacity: 1 });
  });

  it('ends a late row visible, and rows it re-indexes stay visible', () => {
    render(list(['a', 'b']));
    wait(1000);
    screen.rerender(list(['new', 'a', 'b']));
    expect(rowStyle('new').opacity).toBe(0);
    for (const id of ['a', 'b']) expect(rowStyle(id)).toEqual({ opacity: 1 });
    wait(1000);
    expect(rowStyle('new')).toEqual({ opacity: 1 });
  });

  it('ends visible when re-indexed during the entrance, without starting over', () => {
    render(list(['a', 'b']));
    wait(500);
    screen.rerender(list(['new', 'a', 'b']));
    wait(200);
    for (const id of ['a', 'b']) expect(rowStyle(id)).toEqual({ opacity: 1 });
  });

  it('keeps the row mounted when the entrance ends', () => {
    render(list(['a']));
    const before = screen.getByText('a');
    wait(1000);
    expect(screen.getByText('a')).toBe(before);
  });

  it('is visible at once under Reduce Motion', () => {
    jest.spyOn(Reanimated, 'useReducedMotion').mockReturnValue(true);
    render(list(['a', 'b']));
    for (const id of ['a', 'b']) expect(rowStyle(id)).toEqual({ opacity: 1 });
    wait(1000);
    screen.rerender(list(['new', 'a', 'b']));
    expect(rowStyle('new')).toEqual({ opacity: 1 });
  });
});
