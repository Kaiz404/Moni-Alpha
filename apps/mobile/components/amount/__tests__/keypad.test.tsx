import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';

import { Keypad } from '@/components/amount/keypad';
import { keypadTap } from '@/lib/haptics';

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
}));
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual<object>('react-native-reanimated/mock'),
  useReducedMotion: () => false,
}));
jest.mock('@/lib/haptics', () => ({ keypadTap: jest.fn() }));

async function press(name: string) {
  await fireEvent.press(screen.getByTestId(`capture.key.${name}`));
}

beforeEach(() => jest.mocked(keypadTap).mockClear());

describe('Keypad', () => {
  it('passes each key that changes the amount, with Keyboard_Tap', async () => {
    const onKey = jest.fn();
    await render(
      <Keypad
        screen="capture"
        typed="12"
        currency="MYR"
        onKey={onKey}
      />,
    );

    await press('3');
    await press('point');
    await press('back');

    expect(onKey.mock.calls).toEqual([['3'], ['.'], ['back']]);
    expect(keypadTap).toHaveBeenCalledTimes(3);
  });

  it('ignores a third decimal and a second point, without a haptic', async () => {
    const onKey = jest.fn();
    await render(
      <Keypad
        screen="capture"
        typed="12.50"
        currency="MYR"
        onKey={onKey}
      />,
    );

    await press('3');
    await press('point');

    expect(onKey).not.toHaveBeenCalled();
    expect(keypadTap).not.toHaveBeenCalled();
    expect(
      screen.getByTestId('capture.key.3').props.accessibilityState,
    ).toMatchObject({ disabled: true });
  });

  it('has no point key in yen', async () => {
    const onKey = jest.fn();
    await render(
      <Keypad
        screen="capture"
        typed="1234"
        currency="JPY"
        onKey={onKey}
      />,
    );

    expect(screen.queryByTestId('capture.key.point')).toBeNull();
    expect(screen.queryByText('.')).toBeNull();
    expect(screen.getByTestId('capture.key.0')).toBeTruthy();
  });
});
