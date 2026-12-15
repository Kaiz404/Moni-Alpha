import type { ReactNativeOptions } from '@sentry/react-native';

import { sentryBuild } from '../sentry-build.js';

const mockSpanEnd = jest.fn();
const mockSdk = {
  init: jest.fn(),
  setUser: jest.fn(),
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  startInactiveSpan: jest.fn(() => ({ end: mockSpanEnd })),
  lastEventId: jest.fn(() => 'f2c1e0b5a3d84c4e9d8f7a6b5c4d3e2f'),
};
jest.mock('@sentry/react-native', () => mockSdk);

const mockExtra: { sentry?: unknown } = {};
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: mockExtra } } }));

const DSN = 'https://abc@o1.ingest.de.sentry.io/2';

type Adapter = typeof import('../sentry');
function freshAdapter(): Adapter {
  let adapter!: Adapter;
  jest.isolateModules(() => {
    adapter = require('../sentry');
  });
  return adapter;
}

function exerciseEveryCall(adapter: Adapter) {
  adapter.setObservedUser('user-1');
  adapter.reportError(new Error('boom'), 'capture_intake');
  adapter.reportMissedTransaction('com.publicbank.pbbmobile');
  adapter.reportCaptureSpan({
    startMs: 1_000,
    endMs: 3_500,
    attributes: { outcome: 'auto_added', bank_package: 'com.pbb.mypb', ran_in: 'headless', total_ms: 2_500 },
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  delete mockExtra.sentry;
});

describe('a build without a DSN', () => {
  it('has no Sentry plugin, no runtime config, and the app never loads or calls the SDK', () => {
    expect(sentryBuild({})).toBeNull();
    expect(sentryBuild({ EXPO_PUBLIC_SENTRY_DSN: '  ' })).toBeNull();

    const adapter = freshAdapter();
    expect(adapter.initSentry()).toBe(false);
    exerciseEveryCall(adapter);
    expect(adapter.lastSentryEventId()).toBeNull();
    expect(
      [mockSdk.init, mockSdk.setUser, mockSdk.captureException, mockSdk.captureMessage, mockSdk.startInactiveSpan].map(
        (fn) => fn.mock.calls.length,
      ),
    ).toEqual([0, 0, 0, 0, 0]);
  });
});

describe('MoniCat E2E', () => {
  it('reports nothing with the daily DSN in reach, unless the build opts in', () => {
    expect(sentryBuild({ EXPO_PUBLIC_SENTRY_DSN: DSN, APP_VARIANT: 'e2e' })).toBeNull();
    expect(sentryBuild({ EXPO_PUBLIC_SENTRY_DSN: DSN, APP_VARIANT: 'e2e', SENTRY_ENABLE_E2E: '1' })?.runtime).toEqual({
      dsn: DSN,
      environment: 'e2e',
    });
  });
});

describe('a build with a DSN', () => {
  it('inits natively from the plugin, and skips the source map upload without a token', () => {
    expect(sentryBuild({ EXPO_PUBLIC_SENTRY_DSN: DSN, SENTRY_ORG: 'moni', SENTRY_PROJECT: 'moni-android' })).toEqual({
      runtime: { dsn: DSN, environment: 'production' },
      plugin: [
        '@sentry/react-native/expo',
        {
          useNativeInit: true,
          url: 'https://sentry.io/',
          organization: 'moni',
          project: 'moni-android',
          disableAutoUpload: true,
          options: { dsn: DSN, environment: 'production', sendDefaultPii: false },
        },
      ],
    });
    expect(sentryBuild({ EXPO_PUBLIC_SENTRY_DSN: DSN, SENTRY_AUTH_TOKEN: 'sntrys_x' })?.plugin[1].disableAutoUpload).toBe(
      false,
    );
  });

  it('starts the SDK once with no PII, and samples the capture span and nothing else', () => {
    mockExtra.sentry = { dsn: DSN, environment: 'production' };
    const adapter = freshAdapter();
    expect([adapter.initSentry(), adapter.initSentry()]).toEqual([true, true]);
    expect(mockSdk.init).toHaveBeenCalledTimes(1);

    const options = (mockSdk.init.mock.calls as unknown as [ReactNativeOptions][])[0]![0];
    expect(options).toMatchObject({
      dsn: DSN,
      environment: 'production',
      sendDefaultPii: false,
      enableAutoPerformanceTracing: false,
      enableAppStartTracking: false,
      enableCaptureFailedRequests: false,
      attachScreenshot: false,
    });
    const sample = (name: string) =>
      options.tracesSampler!({ name, inheritOrSampleWith: () => 0 } as Parameters<
        NonNullable<ReactNativeOptions['tracesSampler']>
      >[0]);
    expect([sample('capture.alert'), sample('/(tabs)/index')]).toEqual([1, 0]);
  });

  it('sends the user id, the swallowed error, the missed report and the span as Sentry receives them', () => {
    mockExtra.sentry = { dsn: DSN, environment: 'production' };
    const adapter = freshAdapter();
    adapter.initSentry();
    exerciseEveryCall(adapter);

    expect(mockSdk.setUser).toHaveBeenCalledWith({ id: 'user-1' });
    expect(mockSdk.captureException).toHaveBeenCalledWith(new Error('boom'), {
      tags: { where: 'capture_intake' },
    });
    expect(mockSdk.captureMessage).toHaveBeenCalledWith('Missed transaction reported', {
      level: 'warning',
      tags: { bank_package: 'com.pbb.mypb' },
      fingerprint: ['missed-transaction', 'com.pbb.mypb'],
    });
    expect(mockSdk.startInactiveSpan).toHaveBeenCalledWith({
      name: 'capture.alert',
      op: 'capture',
      forceTransaction: true,
      startTime: 1,
      attributes: { outcome: 'auto_added', bank_package: 'com.pbb.mypb', ran_in: 'headless', total_ms: 2_500 },
    });
    expect(mockSpanEnd).toHaveBeenCalledWith(3.5);
    expect(adapter.lastSentryEventId()).toBe('f2c1e0b5a3d84c4e9d8f7a6b5c4d3e2f');
  });
});

describe('a Sentry SDK that throws', () => {
  const failing = () => {
    throw new Error('Sentry transport crashed');
  };

  it('never throws into the caller, and reports no event id', () => {
    mockExtra.sentry = { dsn: DSN, environment: 'production' };
    const adapter = freshAdapter();
    adapter.initSentry();
    for (const fn of [mockSdk.setUser, mockSdk.captureException, mockSdk.captureMessage, mockSdk.startInactiveSpan, mockSdk.lastEventId]) {
      fn.mockImplementationOnce(failing);
    }

    expect(() => exerciseEveryCall(adapter)).not.toThrow();
    expect(adapter.lastSentryEventId()).toBeNull();
  });

  it('leaves Sentry off when init throws', () => {
    mockExtra.sentry = { dsn: DSN, environment: 'production' };
    mockSdk.init.mockImplementationOnce(failing);
    const adapter = freshAdapter();
    expect(adapter.initSentry()).toBe(false);
    exerciseEveryCall(adapter);
    expect(mockSdk.captureException).not.toHaveBeenCalled();
  });
});
