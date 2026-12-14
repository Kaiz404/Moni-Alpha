import 'react-native-gesture-handler/jestSetup';

import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import { router } from 'expo-router';
import { Platform } from 'react-native';

import ProfileScreen from '@/app/profile';
import { readNotificationListenerPermission } from '@/lib/notifications/permission';
import { switchTheme } from '@/lib/theme/reveal';

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual('react-native-reanimated');
  return {
    __esModule: true,
    ...actual,
    default: actual.default,
    useAnimatedKeyboard: () => ({ height: { get: () => 0 } }),
  };
});
let mockTheme: 'light' | 'dark' = 'light';
jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: mockTheme }),
  withUniwind: <T,>(component: T) => component,
  Uniwind: { setTheme: () => {} },
}));
jest.mock('@/lib/theme/reveal', () => ({ switchTheme: jest.fn() }));
jest.mock('expo-router', () => ({
  router: {
    dismissTo: jest.fn(),
    back: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
  },
  useFocusEffect: (effect: () => void) => {
    const { useEffect } = jest.requireActual('react');
    useEffect(effect, [effect]);
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({
    set: () => {},
    getString: () => undefined,
    remove: () => {},
  }),
}));
jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({
    user: {
      id: 'u1',
      email: 'kai@example.com',
      user_metadata: {},
      app_metadata: {},
    },
    signOut: jest.fn(),
  }),
}));
jest.mock('@/components/profile/export-data-row', () => ({
  ExportDataRow: () => null,
}));
jest.mock('@/components/profile/import-data-row', () => ({
  ImportDataRow: () => null,
}));
jest.mock('@/components/merchants/use-merchant-names', () => ({
  useMerchantNames: () => ({ toName: [], named: [] }),
}));
jest.mock('@/lib/notifications/permission', () => ({
  askForNotificationAccess: jest.fn(),
  openNotificationListenerSettings: jest.fn(),
  readNotificationListenerPermission: jest.fn(),
  rebindListenerIfUnbound: jest.fn(() => false),
}));
jest.mock('@/lib/speech/speech-recognition', () => ({
  prepareOfflineSpeechModel: jest.fn(),
}));

jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: async () => ({
    granted: true,
    status: 'granted',
    canAskAgain: true,
  }),
  requestForegroundPermissionsAsync: jest.fn(),
}));
jest.mock('expo-image-picker', () => ({
  getCameraPermissionsAsync: async () => ({
    granted: true,
    status: 'granted',
    canAskAgain: true,
  }),
  requestCameraPermissionsAsync: jest.fn(),
}));
jest.mock('expo-speech-recognition', () => ({
  ExpoSpeechRecognitionModule: {
    getPermissionsAsync: async () => ({
      granted: false,
      status: 'undetermined',
      canAskAgain: true,
    }),
    requestPermissionsAsync: jest.fn(),
  },
}));

const warningBubbles = () =>
  screen.container.queryAll(
    (node) =>
      typeof node.props.className === 'string' &&
      node.props.className.includes('bg-attention-fill'),
  );

const OLD_ROWS = [
  'Bank notifications',
  'Location',
  'Camera',
  'Microphone',
  'Set up',
];

async function showProfile(
  listener: 'authorized' | 'denied' | 'unavailable',
) {
  jest
    .mocked(readNotificationListenerPermission)
    .mockResolvedValue(listener);
  await render(<ProfileScreen />);
  await act(async () => {});
}

beforeEach(() => {
  Platform.OS = 'android';
  jest.mocked(router.push).mockClear();
});

describe('Profile, Capture sources', () => {
  it('is one row that opens the page, with no warning when notifications are on', async () => {
    await showProfile('authorized');

    expect(screen.getByText('Permissions')).toBeTruthy();
    expect(screen.queryByText('Notifications on')).toBeNull();
    expect(warningBubbles()).toHaveLength(0);
    for (const old of OLD_ROWS)
      expect(screen.queryByText(old)).toBeNull();

    await fireEvent.press(
      screen.getByTestId('profile.row.capture-sources'),
    );
    expect(router.push).toHaveBeenCalledWith('/capture-sources');
  });

  it('turns the bubble to attention when notification access is off', async () => {
    await showProfile('denied');
    expect(screen.queryByText('Notifications off')).toBeNull();
    expect(warningBubbles()).toHaveLength(1);
  });

  it('stays a plain row on a phone that cannot read notifications', async () => {
    await showProfile('unavailable');
    expect(screen.getByText('Permissions')).toBeTruthy();
    expect(warningBubbles()).toHaveLength(0);
  });
});

describe('Profile, Main currency', () => {
  const NOTE = 'The whole app uses this currency.';

  it('says what the setting does in one line in the sheet, with no footnote', async () => {
    await showProfile('authorized');
    expect(screen.queryByText(NOTE)).toBeNull();

    await fireEvent.press(
      screen.getByTestId('profile.main-currency'),
    );
    expect(screen.getByText(NOTE)).toBeTruthy();
    expect(
      screen.queryByText(/Only currencies you hold a wallet in/),
    ).toBeNull();
  });
});

describe('Profile, theme button', () => {
  afterEach(() => {
    mockTheme = 'light';
    jest.mocked(switchTheme).mockClear();
  });

  it('switches a light app to dark, and a dark one to light', async () => {
    await render(<ProfileScreen />);
    expect(screen.getByLabelText('Switch to dark mode')).toBeTruthy();
    const at = { nativeEvent: { pageX: 352, pageY: 70 } };
    await fireEvent.press(screen.getByTestId('profile.theme'), at);
    expect(jest.mocked(switchTheme).mock.calls[0]).toEqual([
      'dark',
      { x: 352, y: 70 },
    ]);

    mockTheme = 'dark';
    await screen.rerender(<ProfileScreen />);
    await fireEvent.press(screen.getByTestId('profile.theme'), at);
    expect(jest.mocked(switchTheme).mock.calls[1]).toEqual([
      'light',
      { x: 352, y: 70 },
    ]);
    await act(async () => {});
  });
});
