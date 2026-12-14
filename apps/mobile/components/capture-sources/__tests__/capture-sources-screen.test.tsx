import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import { router } from 'expo-router';
import { Platform } from 'react-native';

import CaptureSourcesScreen from '@/app/capture-sources';
import { retryCaptures } from '@/lib/ai/queue-processor';
import {
  enqueue,
  pruneCompleted,
  requeueGaveUp,
} from '@/lib/ai/processing-queue';
import { markCaptureStatus } from '@/lib/notifications/capture-status';
const MAYBANK = 'com.maybank2u.life';
const MAYBANK_APP = {
  packageName: MAYBANK,
  label: 'Maybank',
  wallets: [{ id: 'w1', name: 'Maybank Savings' }],
  recordsLocation: false,
};

let mockApps: (typeof MAYBANK_APP)[] = [MAYBANK_APP];
let mockNotifications: 'on' | 'off' = 'on';
let mockAlert: {
  alert: { kind: string };
  title: string;
  body: string;
  actionLabel: string;
  fix: () => void;
} | null = null;

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
  withUniwind: <T,>(component: T) => component,
}));
jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), back: jest.fn(), push: jest.fn() },
  useFocusEffect: (effect: () => void) => {
    const { useEffect } = jest.requireActual('react');
    useEffect(effect, [effect]);
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('react-native-mmkv', () => {
  const stores = new Map<string, Map<string, string>>();
  return {
    createMMKV: ({ id }: { id: string }) => {
      const store = stores.get(id) ?? new Map<string, string>();
      stores.set(id, store);
      return {
        set: (key: string, value: string) => store.set(key, value),
        getString: (key: string) => store.get(key),
        remove: (key: string) => store.delete(key),
      };
    },
  };
});
jest.mock('@/lib/ai/queue-processor', () => ({
  retryCaptures: jest.fn(async () => {}),
}));
jest.mock('@/lib/supabase/auto-add-rules', () => ({
  createAutoAddRule: jest.fn(),
  deleteAutoAddRule: jest.fn(),
}));
jest.mock('@/components/capture-sources/use-capture-alert', () => ({
  useCaptureAlert: () => mockAlert,
}));
jest.mock(
  '@/components/capture-sources/keep-capture-running',
  () => ({
    KeepCaptureRunning: () => null,
  }),
);
jest.mock('@/components/capture-sources/use-phone-access', () => ({
  usePhoneAccess: () => ({
    access: {
      notifications: mockNotifications,
      location: 'on',
      camera: 'on',
      microphone: 'on',
    },
    change: jest.fn(),
  }),
}));
jest.mock('@/components/capture-sources/use-linked-apps', () => ({
  useLinkedApps: () => ({ wallets: [], apps: mockApps }),
}));

function gaveUp(id: string, packageName: string) {
  enqueue({
    id,
    type: 'notification',
    status: 'gave_up',
    createdAt: '2026-10-20T04:50:00.000Z',
    notification: {
      id,
      app: packageName,
      packageName,
      title: 'Bank',
      text: 'spent RM1.00',
      time: '1',
      receivedAt: '2026-10-20T04:50:00.000Z',
    },
  });
}

beforeEach(() => {
  Platform.OS = 'android';
  pruneCompleted();
  jest.mocked(retryCaptures).mockClear();
  jest.mocked(router.push).mockClear();
  mockApps = [MAYBANK_APP];
  mockNotifications = 'on';
  mockAlert = null;
});

describe('Permissions', () => {
  it('aggregates notifications into one row with no app named anywhere', async () => {
    await render(<CaptureSourcesScreen />);

    expect(screen.getByText('Notifications')).toBeTruthy();
    expect(screen.getByText('Permissions')).toBeTruthy();
    expect(
      screen.queryByText(
        'Reads alerts from the apps you link on your wallets',
      ),
    ).toBeNull();
    expect(screen.queryByText('Bank notifications')).toBeNull();
    expect(screen.queryByText(/Maybank/)).toBeNull();
    expect(screen.queryByText('Linked apps')).toBeNull();
    expect(screen.queryByText(/Moni works without/)).toBeNull();
    expect(screen.getByTestId('sources.location')).toBeTruthy();
    expect(
      screen.queryByTestId('sources.location.maybank'),
    ).toBeNull();
  });

  it('replaces the notifications row when access is off', async () => {
    mockNotifications = 'off';
    await render(<CaptureSourcesScreen />);

    expect(
      screen.getByText("Moni can't see notifications"),
    ).toBeTruthy();
    expect(screen.queryByText(/Maybank/)).toBeNull();
    expect(screen.queryByTestId('sources.notifications')).toBeNull();
  });

  it('sends a person with no linked app to the wallet pages', async () => {
    mockApps = [];
    await render(<CaptureSourcesScreen />);

    await fireEvent.press(screen.getByTestId('sources.link-app'));
    expect(router.push).toHaveBeenCalledWith('/wallets');
  });

  it('has no link row once an app is linked', async () => {
    await render(<CaptureSourcesScreen />);
    expect(screen.queryByTestId('sources.link-app')).toBeNull();
  });

  it('keeps the Gone quiet banner and its fix', async () => {
    const fix = jest.fn();
    mockAlert = {
      alert: { kind: 'app_quiet' },
      title: 'Maybank has gone quiet',
      body: 'Nothing for 5 days. Add anything Moni missed.',
      actionLabel: 'Add it',
      fix,
    };
    await render(<CaptureSourcesScreen />);

    expect(screen.getByText('Maybank has gone quiet')).toBeTruthy();
    await fireEvent.press(
      screen.getByTestId('sources.capture-alert.fix'),
    );
    expect(fix).toHaveBeenCalledTimes(1);
  });
});

describe('Capture sources after captures gave up', () => {
  it('stays quiet when nothing did', async () => {
    await render(<CaptureSourcesScreen />);
    expect(
      screen.queryByTestId('sources.unreached.retry'),
    ).toBeNull();
  });

  it('counts them in total, including Say it and Scan, and offers Retry', async () => {
    gaveUp('a', MAYBANK);
    gaveUp('b', MAYBANK);
    gaveUp('c', 'com.grab.passenger');
    enqueue({
      id: 'said',
      type: 'text',
      text: 'lunch 12',
      status: 'gave_up',
      createdAt: '2026-10-20T04:50:00.000Z',
    });
    await render(<CaptureSourcesScreen />);

    expect(
      screen.getByText("4 captures couldn't reach Moni."),
    ).toBeTruthy();

    await fireEvent.press(
      screen.getByTestId('sources.unreached.retry'),
    );
    expect(retryCaptures).toHaveBeenCalledWith();
  });

  it('drops the count when a retry goes back in the queue', async () => {
    gaveUp('a', MAYBANK);
    await render(<CaptureSourcesScreen />);
    expect(
      screen.getByText("1 capture couldn't reach Moni."),
    ).toBeTruthy();

    await act(() => {
      requeueGaveUp('a');
      markCaptureStatus('a', 'trying_again');
    });
    expect(
      screen.queryByTestId('sources.unreached.retry'),
    ).toBeNull();
  });
});
