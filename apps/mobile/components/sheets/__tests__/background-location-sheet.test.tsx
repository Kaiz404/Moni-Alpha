import 'react-native-gesture-handler/jestSetup';
import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';

import { BackgroundLocationSheet } from '../background-location-sheet';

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

it('says location is read with the app closed, and continues only on its button', async () => {
  const onTurnOn = jest.fn();
  const onDismiss = jest.fn();
  await render(
    <BackgroundLocationSheet
      open
      onDismiss={onDismiss}
      onExited={() => {}}
      onTurnOn={onTurnOn}
      route="app_settings"
    />,
  );

  expect(screen.getByText('Where you pay')).toBeTruthy();
  expect(
    screen.getByText(
      "Moni records where you pay when your bank's alert arrives, even when the app is closed or not in use.",
    ),
  ).toBeTruthy();
  expect(
    screen.getByText(
      'Tap Permissions, then Location, and pick Allow all the time.',
    ),
  ).toBeTruthy();
  expect(screen.getByText('Open settings')).toBeTruthy();

  await fireEvent.press(
    screen.getByTestId('sheet.where-you-pay.not-now'),
  );
  expect(onDismiss).toHaveBeenCalledTimes(1);
  expect(onTurnOn).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByTestId('sheet.scrim'));
  expect(onDismiss).toHaveBeenCalledTimes(2);
  expect(onTurnOn).not.toHaveBeenCalled();

  await fireEvent.press(
    screen.getByTestId('sheet.where-you-pay.turn-on'),
  );
  expect(onTurnOn).toHaveBeenCalledTimes(1);
});
