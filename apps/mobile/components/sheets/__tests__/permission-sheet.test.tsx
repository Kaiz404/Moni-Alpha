import 'react-native-gesture-handler/jestSetup';
import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';

import { PermissionSheet } from '../permission-sheet';

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
  withUniwind: <T,>(component: T) => component,
}));
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual<object>('react-native-reanimated/mock'),
  useReducedMotion: () => false,
  useAnimatedKeyboard: () => ({
    height: { get: () => 0 },
    state: { get: () => 0 },
  }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const frame = { open: true, onExited: () => {} };

it('says what the microphone is for, and goes on only on Allow', async () => {
  const onAllow = jest.fn();
  const onDismiss = jest.fn();
  await render(
    <PermissionSheet
      {...frame}
      onDismiss={onDismiss}
      onAllow={onAllow}
      permission="microphone"
      blocked={false}
    />,
  );

  expect(screen.getByText('MoniCat needs the microphone')).toBeTruthy();
  expect(
    screen.getByText(
      'So you can say what you bought instead of typing it.',
    ),
  ).toBeTruthy();

  await fireEvent.press(
    screen.getByTestId('sheet.permission.not-now'),
  );
  await fireEvent.press(screen.getByTestId('sheet.scrim'));
  expect(onDismiss).toHaveBeenCalledTimes(2);
  expect(onAllow).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByTestId('sheet.permission.allow'));
  expect(onAllow).toHaveBeenCalledTimes(1);
});

it('offers Open settings once Android stops asking', async () => {
  await render(
    <PermissionSheet
      {...frame}
      onDismiss={() => {}}
      onAllow={() => {}}
      permission="notifications"
      blocked
    />,
  );
  expect(screen.getByText('MoniCat needs notifications')).toBeTruthy();
  expect(screen.getByText('Open settings')).toBeTruthy();
  expect(screen.queryByTestId('sheet.permission.allow')).toBeNull();
});
