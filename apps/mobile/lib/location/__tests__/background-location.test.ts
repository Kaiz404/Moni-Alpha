import * as Location from 'expo-location';
import { Linking, Platform } from 'react-native';

import { openSheet } from '@/lib/sheet/sheet-store';

import { askForBackgroundLocation, locationRoute } from '../background-location';

jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getBackgroundPermissionsAsync: jest.fn(),
  requestBackgroundPermissionsAsync: jest.fn(),
}));
jest.mock('@/lib/sheet/sheet-store', () => ({ openSheet: jest.fn() }));
jest.mock('@/lib/back-in-moni', () => ({ backInMoni: async () => {} }));

const answer = (granted: boolean, canAskAgain = true) =>
  ({ granted, status: granted ? 'granted' : 'undetermined', canAskAgain }) as never;

function android(api: number) {
  jest.replaceProperty(Platform, 'OS', 'android');
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue(api);
}

beforeEach(() => {
  jest.clearAllMocks();
  android(36);
  jest.spyOn(Linking, 'openSettings').mockResolvedValue();
  jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(answer(true));
  jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue(answer(true));
  jest.mocked(Location.getBackgroundPermissionsAsync).mockResolvedValue(answer(false));
  jest.mocked(Location.requestBackgroundPermissionsAsync).mockResolvedValue(answer(true));
});

describe('locationRoute', () => {
  it.each([
    ['Android 16, never allowed', 36, answer(false), answer(false), 'app_settings'],
    ['Android 16, allowed while in use', 36, answer(true), answer(false), 'android_page'],
    ['Android 16, Android stopped asking for all the time', 36, answer(true), answer(false, false), 'app_settings'],
    ['Android 10, never allowed', 29, answer(false), answer(false), 'app_settings'],
    ['Android 10, allowed while in use', 29, answer(true), answer(false), 'android_page'],
    ['Android 9, never allowed', 28, answer(false), answer(false), 'allow_prompt'],
    ['Android 9, Android stopped asking', 28, answer(false, false), answer(false, false), 'app_settings'],
    ['iOS, never asked', null, answer(false), answer(false), 'ios_prompts'],
    ['iOS, iOS stopped asking', null, answer(false, false), answer(false, false), 'ios_settings'],
  ])('%s', (_case, api, foreground, background, route) => {
    expect(locationRoute(foreground, background, api)).toBe(route);
  });
});

it('asks Android for all the time only after Turn on', async () => {
  jest.mocked(openSheet).mockResolvedValue(true);

  expect(await askForBackgroundLocation()).toBe('always');
  expect(openSheet).toHaveBeenCalledWith({ kind: 'backgroundLocation', route: 'android_page' });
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

it("never shows Android's while-in-use prompt on Android 10 and later: Where you pay, then Moni's settings", async () => {
  const order: string[] = [];
  jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValueOnce(answer(false));
  jest.mocked(openSheet).mockImplementation(async () => (order.push('sheet'), true));
  jest.mocked(Linking.openSettings).mockImplementation(async () => {
    order.push('settings');
    jest.mocked(Location.getBackgroundPermissionsAsync).mockResolvedValue(answer(true));
  });

  expect(await askForBackgroundLocation()).toBe('always');
  expect(order).toEqual(['sheet', 'settings']);
  expect(openSheet).toHaveBeenCalledWith({ kind: 'backgroundLocation', route: 'app_settings' });
  expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  expect(Location.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
});

it('reads what the user picked in settings once they are back', async () => {
  jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValueOnce(answer(false));
  jest.mocked(openSheet).mockResolvedValue(true);
  jest.mocked(Linking.openSettings).mockImplementation(async () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(answer(true));
  });

  expect(await askForBackgroundLocation()).toBe('in_use');
});

it('asks Android nothing on Not now when location was never allowed', async () => {
  jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(answer(false));
  jest.mocked(openSheet).mockResolvedValue(null);

  expect(await askForBackgroundLocation()).toBe('off');
  expect(Linking.openSettings).not.toHaveBeenCalled();
  expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
});

it("uses Android 9's one Allow prompt, which is already all the time", async () => {
  android(28);
  jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(answer(false));
  jest.mocked(openSheet).mockResolvedValue(true);

  expect(await askForBackgroundLocation()).toBe('always');
  expect(openSheet).toHaveBeenCalledWith({ kind: 'backgroundLocation', route: 'allow_prompt' });
  expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
});

it('stays in use when the user comes back from Android without Allow all the time', async () => {
  jest.mocked(openSheet).mockResolvedValue(true);
  jest.mocked(Location.requestBackgroundPermissionsAsync).mockResolvedValue(answer(false));

  expect(await askForBackgroundLocation()).toBe('in_use');
});

it('opens Moni settings after Open settings when Android will not ask again', async () => {
  jest.mocked(openSheet).mockResolvedValue(true);
  jest.mocked(Location.getBackgroundPermissionsAsync).mockResolvedValue(answer(false, false));

  expect(await askForBackgroundLocation()).toBe('in_use');
  expect(openSheet).toHaveBeenCalledWith({ kind: 'backgroundLocation', route: 'app_settings' });
  expect(Linking.openSettings).toHaveBeenCalledTimes(1);
  expect(Location.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
});

it("on iOS asks while using, then always, and says in use when Always isn't allowed", async () => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue('18.2');
  jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(answer(false));
  jest.mocked(openSheet).mockResolvedValue(true);
  jest.mocked(Location.requestBackgroundPermissionsAsync).mockResolvedValue(answer(false));

  expect(await askForBackgroundLocation()).toBe('in_use');
  expect(openSheet).toHaveBeenCalledWith({ kind: 'backgroundLocation', route: 'ios_prompts' });
  expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(Location.requestBackgroundPermissionsAsync).toHaveBeenCalledTimes(1);
});
