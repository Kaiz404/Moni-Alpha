import { AppState, Platform } from 'react-native';

import { openSheet } from '@/lib/sheet/sheet-store';

import { askForAutostart, askForBatteryExemption } from '../battery';

const mockNative = {
  isIgnoringBatteryOptimizationsAsync: jest.fn<Promise<boolean>, []>(),
  openBatterySettingsAsync: jest.fn<Promise<boolean>, []>(),
  openAutostartSettingsAsync: jest.fn<Promise<string>, []>(),
};

jest.mock('../../../modules/moni-android-apps', () => ({
  __esModule: true,
  get default() {
    return mockNative;
  },
  isMoniAndroidAppsNativeAvailable: () => true,
}));
jest.mock('@/lib/sheet/sheet-store', () => ({ openSheet: jest.fn() }));
jest.mock('@/lib/toast/toast-store', () => ({ showToast: jest.fn() }));

let appStateListener: ((state: string) => void) | null = null;

/** The user sets Unrestricted (or not) in settings, then comes back to Moni. */
function returnFromSettings(exempt: boolean) {
  mockNative.isIgnoringBatteryOptimizationsAsync.mockResolvedValue(exempt);
  appStateListener?.('background');
  appStateListener?.('active');
}

beforeEach(() => {
  jest.clearAllMocks();
  appStateListener = null;
  jest.replaceProperty(Platform, 'OS', 'android');
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListener = listener as (state: string) => void;
    return { remove: () => (appStateListener = null) } as never;
  });
  mockNative.isIgnoringBatteryOptimizationsAsync.mockResolvedValue(false);
  mockNative.openBatterySettingsAsync.mockImplementation(async () => {
    setTimeout(() => returnFromSettings(true), 0);
    return true;
  });
});

it('is done when the user sets Unrestricted and comes back', async () => {
  jest.mocked(openSheet).mockResolvedValue(true);

  expect(await askForBatteryExemption()).toBe('done');
  expect(openSheet).toHaveBeenCalledWith({ kind: 'settingsGuide', guide: 'battery' });
  expect(mockNative.openBatterySettingsAsync).toHaveBeenCalledTimes(1);
  expect(appStateListener).toBeNull();
});

it('is skipped when the user comes back still optimised', async () => {
  jest.mocked(openSheet).mockResolvedValue(true);
  mockNative.openBatterySettingsAsync.mockImplementation(async () => {
    setTimeout(() => returnFromSettings(false), 0);
    return true;
  });

  expect(await askForBatteryExemption()).toBe('skipped');
});

it('is skipped without opening settings on Not now, back or a tap outside', async () => {
  jest.mocked(openSheet).mockResolvedValue(null);

  expect(await askForBatteryExemption()).toBe('skipped');
  expect(mockNative.openBatterySettingsAsync).not.toHaveBeenCalled();
});

it('skips the sheet when Moni is already exempt', async () => {
  mockNative.isIgnoringBatteryOptimizationsAsync.mockResolvedValue(true);

  expect(await askForBatteryExemption()).toBe('done');
  expect(openSheet).not.toHaveBeenCalled();
});

it('skips the sheet on a phone that cannot tell', async () => {
  jest.replaceProperty(Platform, 'OS', 'ios');

  expect(await askForBatteryExemption()).toBe('skipped');
  expect(openSheet).not.toHaveBeenCalled();
});

it('is skipped without waiting when no settings page opens', async () => {
  jest.useFakeTimers();
  jest.mocked(openSheet).mockResolvedValue(true);
  mockNative.openBatterySettingsAsync.mockResolvedValue(false);

  expect(await askForBatteryExemption()).toBe('skipped');
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
});

it('stops waiting when Android opens nothing Moni leaves for', async () => {
  jest.useFakeTimers();
  jest.mocked(openSheet).mockResolvedValue(true);
  mockNative.openBatterySettingsAsync.mockResolvedValue(true);

  const asked = askForBatteryExemption();
  await jest.advanceTimersByTimeAsync(3_000);

  expect(await asked).toBe('skipped');
  expect(appStateListener).toBeNull();
  jest.useRealTimers();
});

describe('askForAutostart', () => {
  it('opens the Autostart page after the guide sheet', async () => {
    jest.mocked(openSheet).mockResolvedValue(true);
    mockNative.openAutostartSettingsAsync.mockResolvedValue('autostart');
    await askForAutostart();
    expect(openSheet).toHaveBeenCalledWith({ kind: 'settingsGuide', guide: 'autostart' });
    expect(mockNative.openAutostartSettingsAsync).toHaveBeenCalledTimes(1);
  });

  it('stays in MoniCat when the user picks Not now', async () => {
    jest.mocked(openSheet).mockResolvedValue(null);
    await askForAutostart();
    expect(mockNative.openAutostartSettingsAsync).not.toHaveBeenCalled();
  });
});
