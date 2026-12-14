import { Appearance, type ColorSchemeName } from 'react-native';

type SchemeListener = (event: { colorScheme: ColorSchemeName }) => void;

const phone: { scheme: ColorSchemeName; listeners: SchemeListener[] } = { scheme: 'light', listeners: [] };

jest.spyOn(Appearance, 'getColorScheme').mockImplementation(() => phone.scheme);
jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
jest.spyOn(Appearance, 'addChangeListener').mockImplementation((listener) => {
  phone.listeners.push(listener as SchemeListener);
  return { remove: () => {} };
});

// Uniwind's package entry is TypeScript Jest leaves untransformed, so this loads its built native config, which
// subscribes to Appearance when it loads: after the spies.
jest.mock('uniwind', () => {
  const root = require('node:path').join(require.resolve('uniwind'), '../..');
  return jest.requireActual(`${root}/dist/common/core/config/config.native.js`);
});
const { Uniwind } = require('uniwind') as typeof import('uniwind');
const { preferencesMMKV } = require('@/lib/mmkv/preferences') as typeof import('@/lib/mmkv/preferences');
const { THEME_PREFERENCE_KEY, applyStoredThemePreference, getThemePreference, setThemePreference } =
  require('@/lib/theme/preference') as typeof import('@/lib/theme/preference');

function phoneSwitchesTo(scheme: 'light' | 'dark') {
  phone.scheme = scheme;
  for (const listener of phone.listeners) listener({ colorScheme: scheme });
}

function startApp(stored: string | null, scheme: 'light' | 'dark') {
  preferencesMMKV.clearAll();
  if (stored !== null) preferencesMMKV.set(THEME_PREFERENCE_KEY, stored);
  phone.scheme = scheme;
  applyStoredThemePreference();
}

describe('theme preference', () => {
  it.each([
    [null, 'light', 'system', 'light'],
    [null, 'dark', 'system', 'dark'],
    ['system', 'dark', 'system', 'dark'],
    ['light', 'dark', 'light', 'light'],
    ['dark', 'light', 'dark', 'dark'],
    ['sepia', 'dark', 'system', 'dark'],
  ] as const)('stored %p on a %s phone reads %p and opens %s', (stored, scheme, preference, theme) => {
    startApp(stored, scheme);
    expect(getThemePreference()).toBe(preference);
    expect(Uniwind.currentTheme).toBe(theme);
  });

  it('follows the phone switching to dark and back while open, until the user picks', () => {
    startApp(null, 'light');
    phoneSwitchesTo('dark');
    expect(Uniwind.currentTheme).toBe('dark');
    phoneSwitchesTo('light');
    expect(Uniwind.currentTheme).toBe('light');

    setThemePreference('dark');
    phoneSwitchesTo('light');
    expect(Uniwind.currentTheme).toBe('dark');
    expect(preferencesMMKV.getString(THEME_PREFERENCE_KEY)).toBe('dark');
  });

  it('keeps a picked light on a dark phone across a restart', () => {
    startApp(null, 'dark');
    setThemePreference('light');
    phone.scheme = 'dark';
    applyStoredThemePreference();
    expect(Uniwind.currentTheme).toBe('light');
  });
});
