import appJson from '../../app.json';
import { SPLASH } from '../splash';

it("draws the veil as app.json's native splash, light and dark", () => {
  const entry = appJson.expo.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen');
  expect(entry?.[1]).toEqual({
    image: './assets/images/splash-icon.png',
    imageWidth: SPLASH.imageWidth,
    resizeMode: 'contain',
    backgroundColor: SPLASH.backgroundColor,
    dark: { image: './assets/images/splash-icon.png', backgroundColor: SPLASH.backgroundColor },
  });
});

it('cuts the native splash on every Android root mount, warm remounts included', () => {
  jest.isolateModules(() => {
    jest.doMock('react-native', () => {
      const actual = jest.requireActual<typeof import('react-native')>('react-native');
      return Object.create(actual, { Platform: { value: { ...actual.Platform, OS: 'android' } } });
    });
    jest.doMock('expo', () => ({ ...jest.requireActual<object>('expo'), requireOptionalNativeModule: () => ({}) }));
    const SplashScreen = jest.requireMock<{ setOptions: jest.Mock }>('expo-splash-screen');
    SplashScreen.setOptions.mockClear();
    const { coverSplash, markSplashGone } = jest.requireActual<typeof import('../splash')>('../splash');

    expect(coverSplash()).toBe(true);
    markSplashGone();
    expect(coverSplash()).toBe(true);
    expect(SplashScreen.setOptions.mock.calls).toEqual([[{ duration: 0 }], [{ duration: 0 }]]);
  });
});
