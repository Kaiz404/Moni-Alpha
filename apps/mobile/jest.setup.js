process.env.EXPO_PUBLIC_SUPABASE_URL ??=
  'https://example.supabase.co';
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??=
  'sb_publishable_test';

// React Native's preset makes performance.now a jest.fn, and a jest.fn keeps every call and result;
// React reads the clock on every render, so a long run held millions of them until the heap ran out.
globalThis.performance.now = Date.now;

jest.mock('react-native-mmkv', () => ({
  createMMKV: jest.fn(() => {
    const storage = new Map();
    return {
      set: (key, value) => {
        storage.set(key, String(value));
      },
      getString: (key) => storage.get(key),
      getNumber: (key) => Number(storage.get(key)),
      getBoolean: (key) => storage.get(key) === 'true',
      contains: (key) => storage.has(key),
      delete: (key) => {
        storage.delete(key);
      },
      remove: (key) => storage.delete(key),
      getAllKeys: () => [...storage.keys()],
      clearAll: () => {
        storage.clear();
      },
    };
  }),
}));

// Reanimated's mock leaves these out; Press reads useReducedMotion, InPlaceField renders the config, and
// the wallet strip's edge scroll runs on a frame callback.
jest.mock('react-native-worklets', () =>
  require('react-native-worklets/src/mock'),
);
// Gesture Handler 3's GestureDetector throws without a GestureHandlerRootView above it, which app/_layout
// provides; its older handlers skip that check under Jest, so a component test renders without the root.
for (const built of [
  'src/v3/detectors/useEnsureGestureHandlerRootView.ts',
  'lib/module/v3/detectors/useEnsureGestureHandlerRootView.js',
]) {
  jest.mock(
    require('node:path').join(
      require.resolve('react-native-gesture-handler/package.json'),
      '..',
      built,
    ),
    () => ({
      useEnsureGestureHandlerRootView: () => {},
    }),
  );
}
// The mock's useSharedValue makes a new value each render; a device keeps one for the component's life.
jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  useSharedValue: (init) =>
    require('react').useState(() =>
      require('react-native-reanimated/mock').useSharedValue(init),
    )[0],
  makeMutable: (init) =>
    require('react-native-reanimated/mock').useSharedValue(init),
  useReducedMotion: () => false,
  useFrameCallback: () => ({
    setActive: () => {},
    isActive: false,
    callbackId: -1,
  }),
  LayoutAnimationConfig: ({ children }) => children,
}));

// The real module warns that setOptions needs a development build, since Jest passes for Expo Go.
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(async () => true),
  hide: jest.fn(),
  hideAsync: jest.fn(async () => {}),
  setOptions: jest.fn(),
}));

// expo-audio's player class extends a native object Jest doesn't have; a cue just plays nothing.
jest.mock('expo-audio', () => ({
  createAudioPlayer: () => ({
    play: () => {},
    seekTo: () => Promise.resolve(),
  }),
  setAudioModeAsync: () => Promise.resolve(),
}));

// The map's native module is missing under Jest; the sheet host reaches it through the place sheet.
jest.mock('react-native-maps', () => {
  const { View } = jest.requireActual('react-native');
  const { createElement, forwardRef } = jest.requireActual('react');
  const nativeView = (name) =>
    forwardRef(function NativeMapView({ children, testID }, _ref) {
      return createElement(
        View,
        { testID: testID ?? name },
        children,
      );
    });
  return {
    __esModule: true,
    default: nativeView('map-view'),
    Marker: nativeView('map-marker'),
    PROVIDER_GOOGLE: 'google',
  };
});

// Skia's own mock needs CanvasKit's wasm; the charts only need their drawings to mount with their props.
jest.mock('@shopify/react-native-skia', () => {
  const { createElement } = jest.requireActual('react');
  const host = (name) =>
    function SkiaNode(props) {
      return createElement(name, props);
    };
  return {
    __esModule: true,
    BlurMask: host('SkiaBlurMask'),
    Canvas: host('SkiaCanvas'),
    Circle: host('SkiaCircle'),
    ColorMatrix: host('SkiaColorMatrix'),
    DashPathEffect: host('SkiaDashPathEffect'),
    FractalNoise: host('SkiaFractalNoise'),
    Group: host('SkiaGroup'),
    Image: host('SkiaImage'),
    Line: host('SkiaLine'),
    LinearGradient: host('SkiaLinearGradient'),
    Mask: ({ mask, children }) =>
      createElement('SkiaMask', null, mask, children),
    RadialGradient: host('SkiaRadialGradient'),
    Path: host('SkiaPath'),
    Rect: host('SkiaRect'),
    RoundedRect: host('SkiaRoundedRect'),
    useTexture: () => ({ value: null }),
    vec: (x, y) => ({ x, y }),
    rect: (x, y, width, height) => ({ x, y, width, height }),
    rrect: (r, rx, ry) => ({ rect: r, rx, ry }),
  };
});
