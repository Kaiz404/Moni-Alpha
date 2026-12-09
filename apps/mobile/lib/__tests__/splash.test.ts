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
