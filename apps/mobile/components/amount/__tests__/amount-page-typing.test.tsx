import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import { AmountPage } from '@/components/amount/amount-page';
import { TextTile } from '@/components/amount/text-tile';

jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));
jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  withUniwind: <T,>(component: T) => component,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

async function renderPage() {
  await render(
    <AmountPage
      screen="capture"
      header="task"
      title="New expense"
      typed="12"
      onTyped={() => {}}
      currency="MYR"
      direction="expense"
      action={{ label: 'Add expense', onPress: () => {} }}
    >
      <TextTile
        testID="capture.note"
        label="Shop or note"
        icon="pencil-outline"
        value=""
        onChangeText={() => {}}
      />
    </AmountPage>,
  );
}

describe('AmountPage', () => {
  it('puts the keypad away while a note is typed, and keeps Add expense', async () => {
    await renderPage();
    expect(screen.getByTestId('capture.key.1')).toBeTruthy();

    await fireEvent(screen.getByTestId('capture.note'), 'focus');
    await act(() => {});
    expect(screen.queryByTestId('capture.key.1')).toBeNull();
    expect(screen.getByTestId('capture.submit')).toBeTruthy();

    await fireEvent(screen.getByTestId('capture.note'), 'blur');
    expect(screen.getByTestId('capture.key.1')).toBeTruthy();
  });
});

describe('AmountPage with the keyboard up', () => {
  const PAGE_BOTTOM = 800;
  const KEYBOARD_TOP = 500;
  let listeners: Record<string, (() => void)[]>;

  beforeEach(() => {
    listeners = {};
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((
      event: string,
      listener: () => void,
    ) => {
      (listeners[event] ??= []).push(listener);
      return {
        remove: () => {
          listeners[event] = listeners[event].filter((held) => held !== listener);
        },
      };
    }) as unknown as typeof Keyboard.addListener);
    jest.spyOn(Keyboard, 'metrics').mockReturnValue({
      screenX: 0,
      screenY: KEYBOARD_TOP,
      width: 390,
      height: 344,
    });
    jest
      .spyOn(View.prototype, 'measureInWindow')
      .mockImplementation((callback) => callback(0, PAGE_BOTTOM, 390, 0));
  });
  afterEach(() => jest.restoreAllMocks());

  const emit = (event: string) =>
    act(() => listeners[event]?.forEach((listener) => listener()));

  function Typed() {
    const [note, setNote] = useState('');
    return (
      <AmountPage
        screen="capture"
        header="task"
        title="New expense"
        typed="12"
        onTyped={() => {}}
        currency="MYR"
        direction="expense"
        action={{ label: 'Add expense', onPress: () => {} }}
      >
        <TextTile
          testID="capture.note"
          label="Shop or note"
          icon="pencil-outline"
          value={note}
          onChangeText={setNote}
        />
      </AmountPage>
    );
  }

  const offsetOf = (testID: string) => {
    let node = screen.getByTestId(testID);
    let moved = 0;
    while (node.parent) {
      const style = StyleSheet.flatten(node.props.style) ?? {};
      for (const step of (style.transform ?? []) as { translateY?: number }[]) {
        moved += step.translateY ?? 0;
      }
      node = node.parent;
    }
    return moved;
  };

  it('keeps the note where it was while it is typed in, and opens room for Add expense above the keyboard', async () => {
    await render(<Typed />);
    await fireEvent(screen.getByTestId('capture.note'), 'focus');
    await emit('keyboardDidShow');
    await fireEvent.changeText(screen.getByTestId('capture.note'), 'Lunch');

    expect(screen.getByTestId('capture.note').props.value).toBe('Lunch');
    expect(offsetOf('capture.note')).toBe(0);
    expect(StyleSheet.flatten(screen.getByTestId('capture.keyboard-room').props.style)).toEqual({
      height: 312,
    });
  });

  it('closes the room when the keyboard goes away', async () => {
    await render(<Typed />);
    await fireEvent(screen.getByTestId('capture.note'), 'focus');
    await emit('keyboardDidShow');
    await emit('keyboardDidHide');

    expect(StyleSheet.flatten(screen.getByTestId('capture.keyboard-room').props.style)).toEqual({
      height: 0,
    });
  });
});
