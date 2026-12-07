import * as Location from 'expo-location';
import { Linking } from 'react-native';

import { openSheet } from '@/lib/sheet/sheet-store';

import { askForBackgroundLocation } from '../background-location';

jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getBackgroundPermissionsAsync: jest.fn(),
  requestBackgroundPermissionsAsync: jest.fn(),
}));
jest.mock('@/lib/sheet/sheet-store', () => ({ openSheet: jest.fn() }));

const answer = (granted: boolean, canAskAgain = true) =>
  ({ granted, status: granted ? 'granted' : 'undetermined', canAskAgain }) as never;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Linking, 'openSettings').mockResolvedValue();
  jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(answer(true));
  jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue(answer(true));
  jest.mocked(Location.getBackgroundPermissionsAsync).mockResolvedValue(answer(false));
  jest.mocked(Location.requestBackgroundPermissionsAsync).mockResolvedValue(answer(true));
});

it('asks Android for background location only after Turn on', async () => {
  jest.mocked(openSheet).mockResolvedValue(true);

  expect(await askForBackgroundLocation()).toBe('always');
  expect(openSheet).toHaveBeenCalledWith({ kind: 'backgroundLocation', inUseFirst: false });
  expect(Location.requestBackgroundPermissionsAsync).toHaveBeenCalledTimes(1);
});

it('leaves background off without asking Android on Not now, back or a tap outside', async () => {
  jest.mocked(openSheet).mockResolvedValue(null);

  expect(await askForBackgroundLocation()).toBe('in_use');
  expect(Location.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
  expect(Linking.openSettings).not.toHaveBeenCalled();
});

it('skips the sheet when location is already allowed all the time', async () => {
  jest.mocked(Location.getBackgroundPermissionsAsync).mockResolvedValue(answer(true));

  expect(await askForBackgroundLocation()).toBe('always');
  expect(openSheet).not.toHaveBeenCalled();
  expect(Location.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
});

it('shows Where you pay before any Android prompt when location was never allowed', async () => {
  const order: string[] = [];
  jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(answer(false));
  jest.mocked(openSheet).mockImplementation(async () => (order.push('sheet'), true));
  jest.mocked(Location.requestForegroundPermissionsAsync).mockImplementation(
    async () => (order.push('in-use prompt'), answer(true)),
  );
  jest.mocked(Location.requestBackgroundPermissionsAsync).mockImplementation(
    async () => (order.push('background'), answer(true)),
  );

  expect(await askForBackgroundLocation()).toBe('always');
  expect(order).toEqual(['sheet', 'in-use prompt', 'background']);
});

it('asks Android nothing on Not now when location was never allowed', async () => {
  jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(answer(false));
  jest.mocked(openSheet).mockResolvedValue(null);

  expect(await askForBackgroundLocation()).toBe('off');
  expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  expect(Location.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
});

it('stops at the in-use prompt when the user says no there', async () => {
  jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(answer(false));
  jest.mocked(openSheet).mockResolvedValue(true);
  jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue(answer(false));

  expect(await askForBackgroundLocation()).toBe('off');
  expect(Location.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
});

it('stays in use when the user comes back from settings without Allow all the time', async () => {
  jest.mocked(openSheet).mockResolvedValue(true);
  jest.mocked(Location.requestBackgroundPermissionsAsync).mockResolvedValue(answer(false));

  expect(await askForBackgroundLocation()).toBe('in_use');
});

it('opens app settings after Turn on when Android will not ask again', async () => {
  jest.mocked(openSheet).mockResolvedValue(true);
  jest.mocked(Location.getBackgroundPermissionsAsync).mockResolvedValue(answer(false, false));

  expect(await askForBackgroundLocation()).toBe('in_use');
  expect(Linking.openSettings).toHaveBeenCalledTimes(1);
  expect(Location.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
});
