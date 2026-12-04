import { AppRegistry, Platform } from 'react-native';

const mockLoaded: string[] = [];

jest.mock('expo-router/entry', () => {
  mockLoaded.push('router');
  return {};
});
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));
jest.mock('expo-background-task', () => ({
  BackgroundTaskResult: { Success: 1, Failed: 2 },
  registerTaskAsync: jest.fn(async () => {}),
}));
jest.mock('expo-notifications', () => ({ registerTaskAsync: jest.fn(async () => {}) }));
jest.mock('@/lib/ai/queue-processor', () => {
  mockLoaded.push('processor');
  return { processQueue: jest.fn(async () => {}) };
});
jest.mock('@/lib/notifications/notification-filter.core', () => {
  mockLoaded.push('filter');
  throw new Error('filter failed to load');
});

const tasks = new Map<string, (data: { notification?: string }) => Promise<void>>();

beforeAll(() => {
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'android' });
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(AppRegistry, 'registerHeadlessTask').mockImplementation((name, provider) => {
    mockLoaded.push(`registered ${name}`);
    tasks.set(name, provider() as (data: { notification?: string }) => Promise<void>);
  });
  require('../../../index');
});

describe('the capture task registration', () => {
  it('registers before the router loads the app, and loads no capture module until an alert arrives', () => {
    expect(mockLoaded).toEqual([
      'registered RNAndroidNotificationListenerHeadlessJs',
      'registered MoniQueueRun',
      'router',
    ]);
  });

  it('defines and registers the periodic queue task at startup, for WorkManager to wake', () => {
    const { defineTask } = jest.requireMock('expo-task-manager');
    expect(defineTask.mock.calls.map(([name]: [string]) => name)).toContain('moni-queue-retry');
    const { registerTaskAsync } = jest.requireMock('expo-background-task');
    expect(registerTaskAsync).toHaveBeenCalledWith('moni-queue-retry', { minimumInterval: 15 });
  });

  it('survives a capture module that throws while loading', async () => {
    await expect(
      tasks.get('RNAndroidNotificationListenerHeadlessJs')!({ notification: JSON.stringify({ app: 'com.maybank2u.life', text: 'RM1.00' }) }),
    ).resolves.toBeUndefined();

    expect(mockLoaded).toContain('filter');
    expect(console.error).toHaveBeenCalledWith(
      '[NotifCapture] failed to handle notification:',
      'filter failed to load',
    );
  });
});
