import { AppRegistry, Platform } from 'react-native';
import { createMMKV } from 'react-native-mmkv';

import { processQueue } from '@/lib/ai/queue-processor';
import {
  captureHeadlessLocationSnapshot,
  type LocationSnapshot,
} from '@/lib/location/location-snapshot';
import { getAll, pruneCompleted } from '@/lib/ai/processing-queue';
import { writeLinkedPackages } from '@/lib/notifications/linked-packages-cache.core';
import MoniAndroidApps from '@/modules/moni-android-apps';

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
/** CaptureHandoff's native inbox: a payload stays until JS acknowledges it. */
const mockInbox: string[] = [];
jest.mock('@/modules/moni-android-apps', () => ({
  __esModule: true,
  default: {
    peekCaptureInbox: jest.fn(() => [...mockInbox]),
    ackCaptureInbox: jest.fn((payloads: string[]) => {
      for (const payload of payloads) {
        const at = mockInbox.indexOf(payload);
        if (at < 0) throw new Error('acked a payload the inbox does not hold');
        mockInbox.splice(at, 1);
      }
    }),
    requestListenerRebind: jest.fn(() => false),
  },
}));
jest.mock('expo-router/entry', () => ({}));
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));
jest.mock('expo-notifications', () => ({ registerTaskAsync: jest.fn(async () => {}) }));
jest.mock('expo-crypto', () => {
  let next = 0;
  return { randomUUID: () => `00000000-0000-4000-b000-${String(++next).padStart(12, '0')}` };
});
jest.mock('@/lib/ai/queue-processor', () => ({
  processQueue: jest.fn(async () => {}),
  queueRunSettled: jest.fn(async () => {}),
}));
jest.mock('@/lib/location/location-snapshot', () => ({
  captureHeadlessLocationSnapshot: jest.fn(async () => null),
}));

type Payload = {
  key?: string;
  app: string;
  title: string;
  text: string;
  time: string;
  icon?: string;
  iconLarge?: string;
  image?: string;
};
type Entry = Record<string, unknown> & { id: string; status: string };

const MAYBANK = 'com.maybank2u.life';
const ALERT = "MAYBANK: You've spent RM12.00 at KEDAI ABC.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const LOG_KEY = 'captured_notifications';
const notifications = createMMKV({ id: 'moni-notifications' });

type Task = (data: { notification?: string }) => Promise<void>;
const tasks = new Map<string, Task>();
const listener: Task = (data) => tasks.get('RNAndroidNotificationListenerHeadlessJs')!(data);

const log = () => JSON.parse(notifications.getString(LOG_KEY) ?? '[]') as Entry[];

const deliver = (payload: Payload) => listener({ notification: JSON.stringify(payload) });

const payment = (time: string, text = ALERT): Payload => ({
  app: MAYBANK,
  title: 'Maybank',
  text,
  time,
  icon: 'data:image/png;base64,AAAA',
});

beforeAll(() => {
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'android' });
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(AppRegistry, 'registerHeadlessTask').mockImplementation((name, provider) => {
    tasks.set(name, provider() as Task);
  });
  require('../../../index');
});

beforeEach(() => {
  jest.mocked(processQueue).mockClear();
  jest.mocked(MoniAndroidApps.ackCaptureInbox!).mockClear();
  mockInbox.length = 0;
  notifications.remove(LOG_KEY);
  pruneCompleted();
  writeLinkedPackages([MAYBANK]);
});

describe('the headless task', () => {
  it('asks Android to bind the listener again when the process starts', () => {
    expect(MoniAndroidApps.requestListenerRebind).toHaveBeenCalledTimes(1);
  });

  it('queues a linked payment alert under the one UUID its log entry and row share', async () => {
    await deliver(payment('1000'));

    const [entry] = log();
    const queue = getAll();
    expect(log()).toHaveLength(1);
    expect(entry!.id).toMatch(UUID);
    expect(entry!.status).toBe('waiting_for_review');
    expect(queue.map((item) => [item.id, item.type, item.status])).toEqual([
      [entry!.id, 'notification', 'pending'],
    ]);
    expect(processQueue).toHaveBeenCalledTimes(1);
  });

  it('reads any app the user linked, known to Moni or not', async () => {
    writeLinkedPackages(['com.example.anybank']);

    await deliver({
      app: 'com.example.anybank',
      title: 'Any Bank',
      text: 'You paid RM12.00 to KEDAI ABC.',
      time: '1000',
    });

    expect(log()[0]).toMatchObject({
      packageName: 'com.example.anybank',
      packageLinked: true,
      prefilterPassed: true,
      status: 'waiting_for_review',
    });
    expect(getAll().map((item) => item.id)).toEqual([log()[0]!.id]);
    expect(processQueue).toHaveBeenCalledTimes(1);
  });

  it('never queues a payment alert from an app the user did not link', async () => {
    writeLinkedPackages(['com.example.anybank']);

    await deliver({
      app: 'com.example.otherbank',
      title: 'Other Bank',
      text: 'You paid RM12.00 to KEDAI ABC.',
      time: '1000',
    });

    expect(log()[0]).toMatchObject({ packageLinked: false, status: 'not_linked' });
    expect(getAll()).toEqual([]);
    expect(processQueue).not.toHaveBeenCalled();
  });

  it('keeps no icon or image in the queue or the log, which every capture rewrites', async () => {
    await deliver({
      ...payment('1000'),
      iconLarge: 'data:image/png;base64,BBBB',
      image: 'data:image/png;base64,CCCC',
    });

    const [item] = getAll();
    expect(item!.type === 'notification' && item!.notification.text).toBe(ALERT);
    expect(JSON.stringify(item)).not.toContain('base64');
    expect(notifications.getString(LOG_KEY)).not.toContain('base64');
  });

  it('queues the capture before its location arrives, then attaches the location', async () => {
    let arrive!: (snapshot: LocationSnapshot) => void;
    jest
      .mocked(captureHeadlessLocationSnapshot)
      .mockImplementationOnce(() => new Promise((resolve) => (arrive = resolve)));
    const snapshot = {
      latitude: 3.1,
      longitude: 101.6,
      name: null,
      capturedAt: '2026-11-18T00:00:00.000Z',
    };

    const delivered = deliver(payment('1000'));
    await new Promise((resolve) => setImmediate(resolve));

    expect(getAll().map((item) => [item.id, item.locationSnapshot])).toEqual([
      [log()[0]!.id, null],
    ]);
    expect(processQueue).not.toHaveBeenCalled();

    arrive(snapshot);
    await delivered;

    expect(getAll()[0]!.locationSnapshot).toEqual(snapshot);
    expect(processQueue).toHaveBeenCalledTimes(1);
  });

  it('blanks a one-time code, keeps it Ignored, and never queues it', async () => {
    await deliver(payment('1000', 'Your TAC is 482910. RM12.00 payment to KEDAI ABC.'));

    expect(getAll()).toEqual([]);
    expect(processQueue).not.toHaveBeenCalled();
    expect(log()).toHaveLength(1);
    expect(log()[0]).toMatchObject({
      status: 'ignored',
      oneTimeCode: true,
      title: '',
      text: '',
      prefilterPassed: false,
    });
    expect(notifications.getString(LOG_KEY)).not.toContain('482910');
  });

  it('treats a redelivery as a repeat while the first copy is Trying again, and queues nothing more', async () => {
    await deliver(payment('1000'));
    const list = log();
    list[0]!.status = 'trying_again';
    notifications.set(LOG_KEY, JSON.stringify(list));
    const [first] = getAll();

    await deliver(payment('1000'));

    expect(log().map((entry) => entry.status)).toEqual(['ignored', 'trying_again']);
    expect(getAll().map((item) => item.id)).toEqual([first!.id]);
  });

  it.each([
    ['damaged', '[{"id":'],
    ['not a list', '{"id":"x"}'],
  ])('still queues and logs a payment when the stored log is %s', async (_kind, stored) => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    notifications.set(LOG_KEY, stored);

    await deliver(payment('1000'));

    expect(log().map((entry) => entry.status)).toEqual(['waiting_for_review']);
    expect(getAll().map((item) => item.id)).toEqual([log()[0]!.id]);
  });

  it('queues two payments with the same words seconds apart', async () => {
    await deliver({ ...payment('1000'), key: 'k1' });
    await deliver({ ...payment('1030'), key: 'k2' });

    expect(log().map((entry) => entry.status)).toEqual([
      'waiting_for_review',
      'waiting_for_review',
    ]);
    expect(getAll()).toHaveLength(2);
  });

  it('queues a redelivery whose first copy was not queued', async () => {
    writeLinkedPackages([]);
    await deliver({ ...payment('1000'), key: 'k1' });
    writeLinkedPackages([MAYBANK]);

    await deliver({ ...payment('1000'), key: 'k1' });

    expect(log().map((entry) => entry.status)).toEqual(['waiting_for_review', 'not_linked']);
    expect(getAll()).toHaveLength(1);
  });

  it('also takes what the listener kept while Android refused to start the task', async () => {
    mockInbox.push(JSON.stringify(payment('900', `${ALERT} kept`)));

    await deliver(payment('1000'));

    expect(log().map((entry) => [entry.text, entry.status])).toEqual([
      [`${ALERT} kept`, 'waiting_for_review'],
      [ALERT, 'waiting_for_review'],
    ]);
    expect(getAll()).toHaveLength(2);
    expect(mockInbox).toEqual([]);
  });

  it('queues every kept capture before the read starts, and clears the inbox only once they are queued', async () => {
    const kept = [1, 2, 3].map((n) => JSON.stringify({ ...payment(String(900 + n), `${ALERT} kept ${n}`), key: `k${n}` }));
    mockInbox.push(...kept);
    let queuedAtAck: string[] = [];
    jest.mocked(MoniAndroidApps.ackCaptureInbox!).mockImplementationOnce((payloads) => {
      queuedAtAck = getAll().map((item) => (item.type === 'notification' ? item.notification.text : ''));
      mockInbox.splice(0, payloads.length);
    });
    let queuedAtRead: string[] = [];
    jest.mocked(processQueue).mockImplementationOnce(async () => {
      queuedAtRead = getAll().map((item) => (item.type === 'notification' ? item.notification.text : ''));
    });

    await deliver(payment('1000'));

    const everyCapture = [ALERT, `${ALERT} kept 1`, `${ALERT} kept 2`, `${ALERT} kept 3`];
    expect(queuedAtAck.sort()).toEqual(everyCapture);
    expect(jest.mocked(MoniAndroidApps.ackCaptureInbox!).mock.calls).toEqual([[kept]]);
    expect(queuedAtRead.sort()).toEqual(everyCapture);
    expect(processQueue).toHaveBeenCalledTimes(1);
    expect(mockInbox).toEqual([]);
  });

  it('takes a kept capture once even when the inbox kept it after it was queued', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    mockInbox.push(JSON.stringify({ ...payment('900', `${ALERT} kept`), key: 'k-kept' }));
    jest.mocked(MoniAndroidApps.ackCaptureInbox!).mockImplementationOnce(() => {
      throw new Error('process stopped');
    });

    await deliver({ ...payment('1000'), key: 'k1' });
    await deliver({ ...payment('1100'), key: 'k2' });

    expect(getAll()).toHaveLength(3);
    expect(log().map((entry) => [entry.text, entry.status])).toEqual([
      [`${ALERT} kept`, 'ignored'],
      [ALERT, 'waiting_for_review'],
      [`${ALERT} kept`, 'waiting_for_review'],
      [ALERT, 'waiting_for_review'],
    ]);
    expect(mockInbox).toEqual([]);
  });

  it('leaves a kept payload in the inbox when taking it in fails, and clears the rest', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const good = JSON.stringify({ ...payment('901', `${ALERT} kept`), key: 'k-good' });
    const broken = '{not json';
    mockInbox.push(broken, good);

    await deliver(payment('1000'));

    expect(jest.mocked(MoniAndroidApps.ackCaptureInbox!).mock.calls).toEqual([[[good]]]);
    expect(mockInbox).toEqual([broken]);
    expect(getAll()).toHaveLength(2);
  });

  it('keeps the task running until the read of its capture ends', async () => {
    let finishRead!: () => void;
    jest.mocked(processQueue).mockImplementationOnce(
      () => new Promise<void>((resolve) => (finishRead = resolve)),
    );
    let ended = false;

    const task = deliver(payment('1000')).then(() => {
      ended = true;
    });
    await new Promise((resolve) => setImmediate(resolve));

    expect(processQueue).toHaveBeenCalledTimes(1);
    expect(getAll()).toHaveLength(1);
    expect(ended).toBe(false);

    finishRead();
    await task;
    expect(ended).toBe(true);
  });

  it('keeps every capture in the queue past the 50 the log holds', async () => {
    for (let time = 1; time <= 60; time += 1)
      await deliver(payment(String(time), `${ALERT} ${time}`));

    expect(log()).toHaveLength(50);
    expect(getAll()).toHaveLength(60);
    expect(new Set(getAll().map((item) => item.id)).size).toBe(60);
  });
});
