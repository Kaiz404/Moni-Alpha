import type { Observable } from '@legendapp/state';

import type { ExtractResult } from '@repo/types';
import type { NotificationQueueItem } from '../processing-queue';

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
const NOW = new Date('2026-11-01T02:00:00.000Z').getTime();
const ID = '11111111-1111-4111-8111-111111111111';
const PACKAGE = 'com.maybank2u.life';
const ALERT = "MAYBANK: You've spent RM12.00 at KEDAI ABC.";

const UNAVAILABLE: ExtractResult = { status: 'unavailable', reason: 'AI backend error (503)' };
const READ: ExtractResult = {
  status: 'ok',
  extraction: {
    amount: 12,
    type: 'expense',
    currency: 'MYR',
    merchant: 'KEDAI ABC',
    description: 'Lunch',
    walletHint: null,
    categoryHint: null,
    walletId: 'w1',
    transferToWalletHint: null,
    transferToWalletId: null,
    confidence: 0.9,
    reasoning: 'A payment.',
  },
};

const mockExtract = jest.fn<Promise<ExtractResult>, [unknown]>();
const mockStores = new Map<string, Map<string, string>>();
const mockTables: Record<string, Observable<Record<string, Record<string, unknown>>>> = {};
let mockRules: Record<string, unknown>[] = [];
const mockTasks = new Map<string, () => Promise<unknown>>();
const mockSync = { signedIn: true, saved: true };

const ALL_ON = {
  kind: 'answered',
  on: true,
  at: '2026-11-01T00:00:00.000Z',
  uses: { alerts: true, add: true, receipts: true, chat: true },
} as const;
const mockConsent: { value: unknown } = { value: ALL_ON };
jest.mock('react-native-mmkv', () => ({
  createMMKV: ({ id }: { id: string }) => {
    const store = mockStores.get(id) ?? new Map<string, string>();
    mockStores.set(id, store);
    return {
      set: (key: string, value: string) => store.set(key, value),
      getString: (key: string) => store.get(key),
      remove: (key: string) => store.delete(key),
    };
  },
}));
/** WorkManager runs what the task manager holds under the task's name. */
jest.mock('expo-task-manager', () => ({
  defineTask: (name: string, task: () => Promise<unknown>) => mockTasks.set(name, task),
}));
jest.mock('expo-background-task', () => ({
  BackgroundTaskResult: { Success: 1, Failed: 2 },
  registerTaskAsync: async (name: string) => {
    mockTasks.set(`registered:${name}`, async () => {});
  },
}));
/** What the capture health spans carried, as the Sentry SDK received them through Moni's adapter. */
const mockSpans: { attributes: Record<string, unknown> }[] = [];
/** A Sentry SDK that throws on every call once the test says so. */
const mockSentry = { down: false };
function mockSdkCall() {
  if (mockSentry.down) throw new Error('Sentry transport crashed');
}
jest.mock('@sentry/react-native', () => ({
  init: () => {},
  setUser: mockSdkCall,
  captureException: mockSdkCall,
  captureMessage: mockSdkCall,
  lastEventId: mockSdkCall,
  startInactiveSpan: (span: { attributes: Record<string, unknown> }) => {
    mockSdkCall();
    return {
      end: () => {
        mockSdkCall();
        mockSpans.push(span);
      },
    };
  },
}));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: { sentry: { dsn: 'https://abc@o1.ingest.sentry.io/2', environment: 'test' } } } },
}));
const mockStartRunTask = jest.fn(() => true);
jest.mock('@/modules/moni-android-apps', () => ({
  __esModule: true,
  default: { startQueueRunTask: () => mockStartRunTask() },
}));
jest.mock('@/lib/ai/consent/state', () => ({
  currentAiConsent: async () => mockConsent.value,
}));
jest.mock('@/lib/ai/client', () => ({
  getAiClient: () => ({ extractFromNotification: mockExtract }),
}));
jest.mock('@/lib/store', () => {
  if (!mockTables.proposedTransactions$) {
    const { observable } = jest.requireActual('@legendapp/state');
    mockTables.wallets$ = observable({ w1: { id: 'w1', currency: 'MYR', deleted: false } });
    mockTables.transactions$ = observable({});
    mockTables.proposedTransactions$ = observable({});
    mockTables.autoAddRules$ = observable({});
    mockTables.debts$ = observable({});
    mockTables.debtActivities$ = observable({});
  }
  return { ...mockTables, assertMigrated: () => {}, isMigrated: () => true };
});
jest.mock('@/lib/supabase/client', () => ({ getUserId: async () => 'user-1' }));
jest.mock('@/lib/supabase/wallets', () => ({
  walletsArePulled: () => true,
  getWallets: async () => [
    { id: 'w1', name: 'Maybank', currency: 'MYR', notificationPackage: PACKAGE, isActive: true },
  ],
}));
jest.mock('@/lib/supabase/categories', () => ({
  getCategories: async () => [{ id: 'c1', isActive: true }],
}));
jest.mock('@/lib/supabase/auto-add-rules', () => ({ listAutoAddRules: () => mockRules }));
jest.mock('@/lib/wallets/default-wallet', () => ({ getDefaultWalletId: () => 'w1' }));
jest.mock('@/lib/ai/proposal-location-cache', () => ({
  saveProposalLocationSnapshot: jest.fn(),
  getProposalLocationSnapshot: jest.fn(),
  clearProposalLocationSnapshot: jest.fn(),
}));
jest.mock('@/lib/notifications/review-notification', () => ({
  postReviewNotification: jest.fn(async () => {}),
  postAutoAddedNotification: jest.fn(async () => {}),
}));
jest.mock('@/lib/store/headless-sync', () => ({
  ensureStoreSync: async () => mockSync.signedIn,
  waitForSync: async () => mockSync.saved,
}));

type Queue = typeof import('../processing-queue');
type Processor = typeof import('../queue-processor');

/** What a process knows when it starts: only MMKV and the store survive, as after a kill. */
function launch(): { queue: Queue; processor: Processor } {
  jest.resetModules();
  mockTasks.clear();
  require('@/lib/observability/sentry').initSentry();
  return {
    queue: require('../processing-queue'),
    processor: require('../queue-processor'),
  };
}

let nextPostTime = 1;

/** Each call is a new delivery: Android's post time is part of what makes one alert unique. */
function alert(over: Partial<NotificationQueueItem> = {}): NotificationQueueItem {
  const createdAt = over.createdAt ?? new Date(NOW).toISOString();
  return {
    id: ID,
    type: 'notification',
    status: 'pending',
    createdAt,
    notification: {
      id: over.id ?? ID,
      app: 'Maybank',
      packageName: PACKAGE,
      title: 'Maybank',
      text: ALERT,
      time: String(nextPostTime++),
      receivedAt: createdAt,
    },
    ...over,
  };
}

/** Writes the capture log entry the headless task writes at intake. */
function logged(item: NotificationQueueItem) {
  const notifications = mockStores.get('moni-notifications') ?? new Map<string, string>();
  mockStores.set('moni-notifications', notifications);
  const list = JSON.parse(notifications.get('captured_notifications') ?? '[]');
  list.unshift({ ...item.notification, id: item.id, status: 'waiting_for_review' });
  notifications.set('captured_notifications', JSON.stringify(list));
}

function logStatus(id = ID): string | undefined {
  const list = JSON.parse(
    mockStores.get('moni-notifications')?.get('captured_notifications') ?? '[]',
  ) as { id: string; status: string }[];
  return list.find((entry) => entry.id === id)?.status;
}

const queueState = (queue: Queue, id = ID) => {
  const item = queue.getAll().find((entry) => entry.id === id);
  return item && { status: item.status, attempts: item.attempts ?? 0 };
};

const liveRows = (table: string) =>
  Object.values(mockTables[table]!.peek() ?? {}).filter((row) => row && !row.deleted);

/** Lets a run started without awaiting it reach the end of the queue. */
const settle = () => jest.advanceTimersByTimeAsync(1_000);

/** A backend call that answers when the test says. */
function heldAnswer() {
  let answer: (result: ExtractResult) => void = () => {};
  const pending = new Promise<ExtractResult>((resolve) => {
    answer = resolve;
  });
  return { pending, answer };
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  jest.spyOn(console, 'log').mockImplementation(() => {});
  mockExtract.mockReset();
  mockStartRunTask.mockClear();
  mockStores.clear();
  mockSpans.length = 0;
  mockSentry.down = false;
  mockRules = [];
  mockSync.signedIn = true;
  mockSync.saved = true;
  mockConsent.value = ALL_ON;
  mockTables.transactions$?.set({});
  mockTables.proposedTransactions$?.set({});
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('a capture while the backend is down', () => {
  it('stays queued, shows Trying again, and becomes exactly one proposal when the backend returns', async () => {
    const { queue, processor } = launch();
    const item = alert();
    logged(item);
    queue.enqueue(item);
    mockExtract.mockResolvedValueOnce(UNAVAILABLE).mockResolvedValue(READ);

    await processor.processQueue();
    await settle();
    expect(mockExtract).toHaveBeenCalledTimes(1);
    expect(queueState(queue)).toEqual({ status: 'pending', attempts: 1 });
    expect(logStatus()).toBe('trying_again');
    expect(liveRows('proposedTransactions$')).toEqual([]);

    await jest.advanceTimersByTimeAsync(20_000);
    expect(mockExtract).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(11_000);
    await settle();
    expect(mockExtract).toHaveBeenCalledTimes(2);
    expect(queueState(queue)).toEqual({ status: 'done', attempts: 1 });
    expect(logStatus()).toBe('waiting_for_review');
    expect(liveRows('proposedTransactions$').map((row) => row.id)).toEqual([ID]);

    await jest.advanceTimersByTimeAsync(2 * HOUR);
    expect(mockExtract).toHaveBeenCalledTimes(2);
    expect(liveRows('proposedTransactions$')).toHaveLength(1);
  });

  it('tries one item per run, because an outage is shared', async () => {
    const { queue, processor } = launch();
    queue.enqueue(alert({ id: 'a' }));
    queue.enqueue(alert({ id: 'b' }));
    queue.enqueue(alert({ id: 'c' }));
    mockExtract.mockResolvedValue(UNAVAILABLE);

    await processor.processQueue();
    await settle();
    expect(mockExtract).toHaveBeenCalledTimes(1);
    expect(queue.getAll().map((item) => [item.id, item.status, item.attempts ?? 0])).toEqual([
      ['a', 'pending', 1],
      ['b', 'pending', 0],
      ['c', 'pending', 0],
    ]);
  });

  it('doubles the wait from 30s up to 1h, and starts over once the backend answers', () => {
    const { queue } = launch();
    queue.enqueue(alert());
    const waits = Array.from({ length: 9 }, () => queue.markRetry(ID, NOW).retryInMs);
    expect(waits).toEqual([
      30_000, 60_000, 120_000, 240_000, 480_000, 960_000, 1_920_000, 3_600_000, 3_600_000,
    ]);
    queue.markDone(ID);
    expect(queue.markRetry(ID, NOW).retryInMs).toBe(30_000);
  });

  it('retries on the next capture without waiting out the backoff', async () => {
    const { queue, processor } = launch();
    queue.enqueue(alert({ id: 'first' }));
    mockExtract.mockResolvedValueOnce(UNAVAILABLE).mockResolvedValue(READ);
    await processor.processQueue();
    await settle();

    queue.enqueue(alert({ id: 'second' }));
    await processor.processQueue();
    await settle();
    expect(queueState(queue, 'second')).toEqual({ status: 'done', attempts: 0 });
    expect(queueState(queue, 'first')).toEqual({ status: 'done', attempts: 1 });
  });

  it('never lets an item that always fails hold back a fresh one', () => {
    const { queue } = launch();
    queue.enqueue(alert({ id: 'stuck', attempts: 3, createdAt: new Date(NOW - HOUR).toISOString() }));
    queue.enqueue(alert({ id: 'fresh' }));
    expect(queue.peekPending()?.id).toBe('fresh');
  });
});

describe("an alert while Moni's AI is off for alerts", () => {
  const CONSENT_OFF: ExtractResult = { status: 'unavailable', reason: 'consent' };
  const ALERTS_OFF = { ...ALL_ON, uses: { ...ALL_ON.uses, alerts: false } };

  it('waits as AI is off without a backoff, never gives up, and is read once alerts are on', async () => {
    const { queue, processor } = launch();
    mockConsent.value = ALERTS_OFF;
    const item = alert();
    logged(item);
    queue.enqueue(item);
    queue.enqueue(alert({ id: 'next' }));
    mockExtract.mockResolvedValue(CONSENT_OFF);

    await processor.processQueue();
    await settle();
    expect(mockExtract).toHaveBeenCalledTimes(2);
    expect(queueState(queue)).toEqual({ status: 'needs_ai', attempts: 0 });
    expect(queueState(queue, 'next')).toEqual({ status: 'needs_ai', attempts: 0 });
    expect(logStatus()).toBe('needs_ai');

    await jest.advanceTimersByTimeAsync(8 * DAY);
    await processor.processQueue();
    await settle();
    expect(mockExtract).toHaveBeenCalledTimes(2);
    expect(queueState(queue)).toEqual({ status: 'needs_ai', attempts: 0 });

    mockConsent.value = ALL_ON;
    mockExtract.mockResolvedValue(READ);
    await processor.processQueue();
    await settle();
    expect(queueState(queue)).toEqual({ status: 'done', attempts: 0 });
    expect(logStatus()).toBe('waiting_for_review');
    expect(liveRows('proposedTransactions$').map((row) => row.id)).toContain(ID);
  });
});

describe('triggers that overlap', () => {
  it('reads a capture once when the listener, app open and a retry all ask during one run', async () => {
    const { queue, processor } = launch();
    const item = alert();
    logged(item);
    queue.enqueue(item);
    const backend = heldAnswer();
    mockExtract.mockReturnValueOnce(backend.pending).mockResolvedValue(READ);

    const listener = processor.processQueue();
    const appOpen = processor.processQueue();
    const retry = processor.retryCaptures();
    await settle();
    expect(mockExtract).toHaveBeenCalledTimes(1);
    expect(queueState(queue)).toEqual({ status: 'processing', attempts: 0 });

    backend.answer(READ);
    await Promise.all([listener, appOpen, retry]);
    expect(mockExtract).toHaveBeenCalledTimes(1);
    expect(queueState(queue)).toEqual({ status: 'done', attempts: 0 });
    expect(logStatus()).toBe('waiting_for_review');
    expect(liveRows('proposedTransactions$').map((row) => row.id)).toEqual([ID]);
  });

  it('reads a capture queued during a run before the run ends, and the listener waits for it', async () => {
    const { queue, processor } = launch();
    queue.enqueue(alert({ id: 'bank' }));
    const backend = heldAnswer();
    mockExtract.mockReturnValueOnce(backend.pending).mockResolvedValue(READ);

    const first = processor.processQueue();
    await settle();
    queue.enqueue(alert({ id: 'e-wallet' }));
    const second = processor.processQueue();

    backend.answer(READ);
    await second;
    expect(queueState(queue, 'bank')).toEqual({ status: 'done', attempts: 0 });
    expect(queueState(queue, 'e-wallet')).toEqual({ status: 'done', attempts: 0 });
    await first;
    expect(mockExtract).toHaveBeenCalledTimes(2);
  });

  it('reads an alert released by turning alerts on during a run, before the run ends', async () => {
    const { queue, processor } = launch();
    mockConsent.value = { ...ALL_ON, uses: { ...ALL_ON.uses, alerts: false } };
    queue.enqueue(alert({ id: 'waiting' }));
    mockExtract.mockResolvedValueOnce({ status: 'unavailable', reason: 'consent' });
    await processor.processQueue();
    expect(queueState(queue, 'waiting')).toEqual({ status: 'needs_ai', attempts: 0 });

    queue.enqueue(alert({ id: 'bank' }));
    const backend = heldAnswer();
    mockExtract.mockReturnValueOnce(backend.pending).mockResolvedValue(READ);
    const run = processor.processQueue();
    await settle();
    mockConsent.value = ALL_ON;
    const consentTurnedOn = processor.processQueue();

    backend.answer(READ);
    await run;
    expect(queueState(queue, 'bank')).toEqual({ status: 'done', attempts: 0 });
    expect(queueState(queue, 'waiting')).toEqual({ status: 'done', attempts: 0 });
    await consentTurnedOn;
    expect(mockExtract).toHaveBeenCalledTimes(3);
  });

  it('settles with the run in progress, without starting another pass', async () => {
    const { queue, processor } = launch();
    queue.enqueue(alert());
    const backend = heldAnswer();
    mockExtract.mockReturnValueOnce(backend.pending);
    let settled = false;

    await expect(processor.queueRunSettled()).resolves.toBeUndefined();
    const run = processor.processQueue();
    const runTask = processor.queueRunSettled().then(() => {
      settled = true;
    });
    await settle();
    expect(settled).toBe(false);

    backend.answer(READ);
    await run;
    await runTask;
    expect(settled).toBe(true);
    expect(mockExtract).toHaveBeenCalledTimes(1);
    expect(queueState(queue)).toEqual({ status: 'done', attempts: 0 });
  });

  it('asks Android to keep timers going once per run, not once per call that joins it', async () => {
    const { queue, processor } = launch();
    queue.enqueue(alert());
    const backend = heldAnswer();
    mockExtract.mockReturnValueOnce(backend.pending);

    const run = processor.processQueue();
    const joined = processor.processQueue();
    backend.answer(READ);
    await Promise.all([run, joined]);
    expect(mockStartRunTask).toHaveBeenCalledTimes(1);

    await processor.processQueue();
    expect(mockStartRunTask).toHaveBeenCalledTimes(2);
  });

  it('starts a fresh run once the last one has ended', async () => {
    const { queue, processor } = launch();
    queue.enqueue(alert({ id: 'first' }));
    mockExtract.mockResolvedValue(READ);
    await processor.processQueue();

    queue.enqueue(alert({ id: 'later' }));
    await processor.processQueue();
    expect(queueState(queue, 'later')).toEqual({ status: 'done', attempts: 0 });
    expect(mockExtract).toHaveBeenCalledTimes(2);
  });

  it('keeps working after a call that threw', async () => {
    const { queue, processor } = launch();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    queue.enqueue(alert());
    mockExtract.mockRejectedValueOnce(new Error('socket hang up')).mockResolvedValue(READ);

    await expect(processor.processQueue()).resolves.toBeUndefined();
    expect(queueState(queue)).toEqual({ status: 'pending', attempts: 1 });

    await processor.processQueue();
    expect(queueState(queue)).toEqual({ status: 'done', attempts: 1 });
  });
});

describe('the periodic task', () => {
  it('reads a capture the listener could not, with Moni closed', async () => {
    const first = launch();
    first.queue.enqueue(alert());
    mockExtract.mockResolvedValueOnce(UNAVAILABLE);
    await first.processor.processQueue();
    expect(queueState(first.queue)).toEqual({ status: 'pending', attempts: 1 });

    const woken = launch();
    const { defineQueueTask, registerQueueTask, QUEUE_TASK } = require('../queue-task');
    defineQueueTask(woken.processor.processQueue);
    await registerQueueTask();
    mockExtract.mockResolvedValue(READ);
    await expect(mockTasks.get(QUEUE_TASK)!()).resolves.toBe(1);
    expect(queueState(woken.queue)).toEqual({ status: 'done', attempts: 1 });
    expect(liveRows('proposedTransactions$').map((row) => row.id)).toEqual([ID]);
  });
});

describe('a chat receipt waiting on the reader', () => {
  it('stops waiting as soon as the first try fails, and stays queued', async () => {
    const { queue, processor } = launch();
    const { waitForProposal } = require('@/lib/proposals/proposal-wait');
    queue.enqueue(alert());
    mockExtract.mockResolvedValue(UNAVAILABLE);
    const waited = waitForProposal(ID);

    await processor.processQueue();
    await settle();
    await expect(waited).resolves.toBe('retrying');
    expect(queueState(queue)).toEqual({ status: 'pending', attempts: 1 });
  });
});

describe('a capture across a kill', () => {
  it('resumes a failed item after a restart and creates one proposal', async () => {
    const first = launch();
    const item = alert();
    logged(item);
    first.queue.enqueue(item);
    mockExtract.mockResolvedValueOnce(UNAVAILABLE);
    await first.processor.processQueue();
    await settle();
    expect(queueState(first.queue)).toEqual({ status: 'pending', attempts: 1 });

    const second = launch();
    expect(queueState(second.queue)).toEqual({ status: 'pending', attempts: 1 });
    mockExtract.mockResolvedValue(READ);
    await second.processor.processQueue();
    await settle();
    expect(queueState(second.queue)).toEqual({ status: 'done', attempts: 1 });
    expect(logStatus()).toBe('waiting_for_review');
    expect(liveRows('proposedTransactions$').map((row) => row.id)).toEqual([ID]);
  });

  it('resumes an item killed mid-request, which had stayed processing', async () => {
    const first = launch();
    first.queue.enqueue(alert());
    mockExtract.mockReturnValueOnce(new Promise(() => {}));
    void first.processor.processQueue();
    await settle();
    expect(queueState(first.queue)).toEqual({ status: 'processing', attempts: 0 });

    const second = launch();
    mockExtract.mockResolvedValue(READ);
    await second.processor.processQueue();
    await settle();
    expect(queueState(second.queue)).toEqual({ status: 'done', attempts: 0 });
    expect(liveRows('proposedTransactions$')).toHaveLength(1);
  });

  it('does not write a second proposal when the kill came after the first was written', async () => {
    const first = launch();
    const item = alert();
    logged(item);
    first.queue.enqueue(item);
    mockExtract.mockResolvedValue(READ);
    await first.processor.processQueue();
    await settle();
    expect(liveRows('proposedTransactions$')).toHaveLength(1);
    mockExtract.mockClear();

    first.queue.markProcessing(ID);
    const second = launch();
    await second.processor.processQueue();
    await settle();
    expect(mockExtract).not.toHaveBeenCalled();
    expect(queueState(second.queue)).toEqual({ status: 'done', attempts: 0 });
    expect(liveRows('proposedTransactions$')).toHaveLength(1);
  });

  it('does not write a second transaction for a routine alert', async () => {
    mockRules = [
      { merchantKey: 'kedai abc', sourceApp: PACKAGE, walletId: 'w1', categoryId: 'c1' },
    ];
    const first = launch();
    const item = alert();
    logged(item);
    first.queue.enqueue(item);
    mockExtract.mockResolvedValue(READ);
    await first.processor.processQueue();
    await settle();
    expect(liveRows('transactions$').map((row) => row.id)).toEqual([ID]);
    expect(logStatus()).toBe('auto_added');
    const { postAutoAddedNotification } = jest.requireMock('@/lib/notifications/review-notification');
    expect(postAutoAddedNotification.mock.calls).toEqual([[ID]]);
    mockExtract.mockClear();

    first.queue.markProcessing(ID);
    const second = launch();
    await second.processor.processQueue();
    await settle();
    expect(mockExtract).not.toHaveBeenCalled();
    expect(queueState(second.queue)).toEqual({ status: 'done', attempts: 0 });
    expect(liveRows('transactions$').map((row) => row.id)).toEqual([ID]);
    expect(logStatus()).toBe('auto_added');
  });
});

describe('a capture written while Supabase is out of reach', () => {
  it('stays queued and unannounced until Supabase accepts the proposal, then is done once', async () => {
    const { queue, processor } = launch();
    const { postReviewNotification } = jest.requireMock('@/lib/notifications/review-notification');
    const item = alert();
    logged(item);
    queue.enqueue(item);
    mockExtract.mockResolvedValue(READ);
    mockSync.saved = false;

    await processor.processQueue();
    await settle();
    expect(liveRows('proposedTransactions$').map((row) => row.id)).toEqual([ID]);
    expect(queueState(queue)).toEqual({ status: 'pending', attempts: 1 });
    expect(logStatus()).toBe('trying_again');
    expect(postReviewNotification).not.toHaveBeenCalled();

    mockSync.saved = true;
    await jest.advanceTimersByTimeAsync(31_000);
    await settle();
    expect(mockExtract).toHaveBeenCalledTimes(1);
    expect(queueState(queue)).toEqual({ status: 'done', attempts: 1 });
    expect(logStatus()).toBe('waiting_for_review');
    expect(postReviewNotification).toHaveBeenCalledTimes(1);
    expect(liveRows('proposedTransactions$')).toHaveLength(1);
  });

  it('leaves the queue alone while no one is signed in', async () => {
    const { queue, processor } = launch();
    queue.enqueue(alert());
    mockExtract.mockResolvedValue(READ);
    mockSync.signedIn = false;

    await processor.processQueue();
    await settle();
    expect(mockExtract).not.toHaveBeenCalled();
    expect(queueState(queue)).toEqual({ status: 'pending', attempts: 0 });
  });
});

describe('a genuine skip', () => {
  it('stays terminal, shows Ignored, and is never retried', async () => {
    const { queue, processor } = launch();
    const item = alert();
    logged(item);
    queue.enqueue(item);
    mockExtract.mockResolvedValue({ status: 'skipped', reason: 'Not a transaction' });

    await processor.processQueue();
    await settle();
    await jest.advanceTimersByTimeAsync(2 * HOUR);
    await processor.processQueue();
    await settle();
    expect(mockExtract).toHaveBeenCalledTimes(1);
    expect(queueState(queue)).toEqual({ status: 'error', attempts: 0 });
    expect(logStatus()).toBe('ignored');
    expect(liveRows('proposedTransactions$')).toEqual([]);
  });

  it('stays terminal for a one-time code, which never reaches the backend', async () => {
    const { queue, processor } = launch();
    const base = alert();
    const item = { ...base, notification: { ...base.notification, text: 'Your TAC is 482910' } };
    logged(item);
    queue.enqueue(item);

    await processor.processQueue();
    await settle();
    expect(mockExtract).not.toHaveBeenCalled();
    expect(queueState(queue)).toEqual({ status: 'error', attempts: 0 });
    expect(logStatus()).toBe('ignored');
  });
});

describe('giving up', () => {
  const eightDaysOld = () => alert({ createdAt: new Date(NOW - 8 * DAY).toISOString() });

  it('still tries an old capture once, in case the backend is back', async () => {
    const { queue, processor } = launch();
    queue.enqueue(eightDaysOld());
    mockExtract.mockResolvedValue(READ);
    await processor.processQueue();
    await settle();
    expect(queueState(queue)).toEqual({ status: 'done', attempts: 0 });
  });

  it('shows the status, counts it for Capture sources, stops retrying, and Retry brings it back', async () => {
    const { queue, processor } = launch();
    const { unreachedCounts, unreachedLine } = require('@/lib/notifications/capture-health');
    const item = eightDaysOld();
    logged(item);
    queue.enqueue(item);
    mockExtract.mockResolvedValueOnce(UNAVAILABLE).mockResolvedValue(READ);

    await processor.processQueue();
    await settle();
    expect(queueState(queue)).toEqual({ status: 'gave_up', attempts: 1 });
    expect(logStatus()).toBe('gave_up');
    const { groupCaptureLog } = require('@/lib/notifications/capture-log');
    const stored = JSON.parse(
      mockStores.get('moni-notifications')!.get('captured_notifications')!,
    );
    expect(groupCaptureLog(stored, new Date(NOW))[0].items[0].label).toBe("Couldn't reach Moni");

    const counts = unreachedCounts(queue.listGaveUp());
    expect(counts).toEqual({ total: 1, byPackage: { [PACKAGE]: 1 } });
    expect(unreachedLine(counts, PACKAGE)).toBe("1 couldn't reach Moni");
    expect(unreachedLine(counts, 'com.grab.driver')).toBeNull();

    await jest.advanceTimersByTimeAsync(2 * HOUR);
    expect(mockExtract).toHaveBeenCalledTimes(1);

    const retried = processor.retryCaptures(ID);
    expect(logStatus()).toBe('trying_again');
    await retried;
    expect(mockExtract).toHaveBeenCalledTimes(2);
    expect(queueState(queue)).toEqual({ status: 'done', attempts: 0 });
    expect(logStatus()).toBe('waiting_for_review');
    expect(liveRows('proposedTransactions$')).toHaveLength(1);
    expect(unreachedCounts(queue.listGaveUp())).toEqual({ total: 0, byPackage: {} });
  });

  it('gives up on every stale capture at once, not one per try', () => {
    const { queue } = launch();
    const stale = new Date(NOW - 8 * DAY).toISOString();
    queue.enqueue(alert({ id: 'tried', createdAt: stale }));
    queue.enqueue(alert({ id: 'waiting', createdAt: stale }));
    queue.enqueue(alert({ id: 'recent' }));
    queue.markRetry('tried', NOW);
    expect(queue.getAll().map((item) => [item.id, item.status])).toEqual([
      ['tried', 'gave_up'],
      ['waiting', 'gave_up'],
      ['recent', 'pending'],
    ]);
  });
});

describe('the queue size', () => {
  it('holds 200 live items, dropping finished work first and an unread capture last', () => {
    const { queue } = launch();
    const at = (index: number) => new Date(NOW + index * 1_000).toISOString();
    queue.enqueue(alert({ id: 'gave-up', status: 'gave_up', createdAt: at(-2) }));
    const oldest = alert({ id: 'oldest', createdAt: at(-1) });
    logged(oldest);
    queue.enqueue(oldest);
    for (let index = 0; index < 25; index++) {
      queue.enqueue(alert({ id: `done-${index}`, status: 'done', createdAt: at(index) }));
    }
    expect(queue.getAll()).toHaveLength(22);
    expect(queueState(queue, 'done-0')).toBeUndefined();
    expect(queueState(queue, 'done-5')).toEqual({ status: 'done', attempts: 0 });

    for (let index = 0; index < 198; index++) {
      queue.enqueue(alert({ id: `live-${index}`, createdAt: at(index) }));
    }
    expect(queue.getPendingCount()).toBe(199);
    expect(queueState(queue, 'gave-up')).toEqual({ status: 'gave_up', attempts: 0 });

    queue.enqueue(alert({ id: 'one-over', createdAt: at(500) }));
    expect(queueState(queue, 'gave-up')).toBeUndefined();
    expect(queueState(queue, 'oldest')).toEqual({ status: 'pending', attempts: 0 });

    queue.enqueue(alert({ id: 'two-over', createdAt: at(501) }));
    expect(queueState(queue, 'oldest')).toBeUndefined();
    expect(logStatus('oldest')).toBe('gave_up');
  });
});

describe('a capture held on the failed page', () => {
  it('is left alone until the page lets go of it', async () => {
    const { queue, processor } = launch();
    queue.enqueue(alert({ id: 'on-screen' }));
    queue.enqueue(alert({ id: 'held', status: 'held' }));
    mockExtract.mockResolvedValue(READ);
    await processor.processQueue();
    await settle();
    queue.enqueue(alert({ id: 'held-next', status: 'held' }));
    await processor.processQueue();
    await settle();
    expect(queueState(queue, 'held-next')).toEqual({ status: 'held', attempts: 0 });

    queue.releaseHeld('held-next');
    await processor.processQueue();
    await settle();
    expect(queueState(queue, 'held-next')).toEqual({ status: 'done', attempts: 0 });
  });

  it('comes back after a kill on the failed page', async () => {
    const first = launch();
    first.queue.enqueue(alert({ status: 'held' }));

    const second = launch();
    mockExtract.mockResolvedValue(READ);
    await second.processor.processQueue();
    await settle();
    expect(queueState(second.queue)).toEqual({ status: 'done', attempts: 0 });
    expect(liveRows('proposedTransactions$')).toHaveLength(1);
  });
});

describe('signing out', () => {
  it('leaves nothing for the next account on this phone', () => {
    const { queue } = launch();
    queue.enqueue(alert());
    queue.markRetry(ID, NOW);
    queue.pruneCompleted();
    expect(queue.getAll()).toEqual([]);
    expect(queue.markRetry(ID, NOW).retryInMs).toBe(30_000);
  });
});

describe('capture health', () => {
  const spanAttributes = () => mockSpans.map((span) => span.attributes);

  it('sends one span from the alert to its saved row, with the queue wait, the AI read and where it ran', async () => {
    const { queue, processor } = launch();
    queue.enqueue(alert({ createdAt: new Date(NOW - 2_000).toISOString() }));
    const backend = heldAnswer();
    mockExtract.mockReturnValueOnce(backend.pending);

    const run = processor.processQueue('headless');
    await jest.advanceTimersByTimeAsync(1_500);
    backend.answer(READ);
    await run;

    expect(spanAttributes()).toEqual([
      {
        outcome: 'waiting_for_review',
        bank_package: PACKAGE,
        ran_in: 'headless',
        total_ms: 3_500,
        queue_wait_ms: 2_000,
        ai_read_ms: 1_500,
      },
    ]);
  });

  it('sends nothing while the backend is down, and one span once the alert is saved', async () => {
    const { queue, processor } = launch();
    require('@/lib/observability/capture-span').markAppMounted();
    queue.enqueue(alert());
    mockExtract.mockResolvedValueOnce(UNAVAILABLE).mockResolvedValue(READ);

    await processor.processQueue();
    await settle();
    expect(mockSpans).toEqual([]);

    await jest.advanceTimersByTimeAsync(31_000);
    await settle();
    expect(spanAttributes().map((span) => [span.outcome, span.ran_in, span.queue_wait_ms])).toEqual([
      ['waiting_for_review', 'app', 30_000],
    ]);
  });

  it("names a skip by a fixed reason, never the AI's words", async () => {
    const { queue, processor } = launch();
    queue.enqueue(alert());
    mockExtract.mockResolvedValue({ status: 'skipped', reason: 'Cashback promo of RM50 from KEDAI ABC' });

    await processor.processQueue();
    expect(spanAttributes().map((span) => span.outcome)).toEqual(['failed:other']);
  });

  it('sends one failed span when an alert gives up, and none again when a Retry later saves it', async () => {
    const { queue, processor } = launch();
    queue.enqueue(alert({ createdAt: new Date(NOW - 8 * DAY).toISOString() }));
    mockExtract.mockResolvedValueOnce(UNAVAILABLE).mockResolvedValue(READ);

    await processor.processQueue();
    expect(queueState(queue)).toEqual({ status: 'gave_up', attempts: 1 });
    expect(spanAttributes().map((span) => [span.outcome, span.total_ms])).toEqual([
      ['failed:gave_up', 8 * DAY],
    ]);

    await processor.retryCaptures(ID);
    expect(queueState(queue)).toEqual({ status: 'done', attempts: 0 });
    expect(mockSpans).toHaveLength(1);
  });

  it('names the evening reply as where an alert it read ran', async () => {
    const { queue, processor } = launch();
    queue.enqueue(alert());
    mockExtract.mockResolvedValue(READ);
    await processor.processQueue('evening_reply');
    expect(spanAttributes().map((span) => [span.outcome, span.ran_in])).toEqual([
      ['waiting_for_review', 'evening_reply'],
    ]);
  });

  it('names a retry by its timer in a process that never drew a screen as headless', async () => {
    const { queue, processor } = launch();
    queue.enqueue(alert());
    mockExtract.mockResolvedValueOnce(UNAVAILABLE).mockResolvedValue(READ);

    await processor.processQueue('headless');
    await jest.advanceTimersByTimeAsync(31_000);
    await settle();
    expect(spanAttributes().map((span) => [span.outcome, span.ran_in])).toEqual([
      ['waiting_for_review', 'headless'],
    ]);
  });

  it('names a run nobody named, and a capture that gives up there, by whether the app has drawn', async () => {
    const stale = () => alert({ id: 'stale', createdAt: new Date(NOW - 8 * DAY).toISOString() });
    const headless = launch();
    headless.queue.enqueue(stale());
    headless.queue.markRetry('stale', NOW);

    const app = launch();
    require('@/lib/observability/capture-span').markAppMounted();
    app.queue.enqueue(alert({ id: 'fresh' }));
    mockExtract.mockResolvedValue(READ);
    await app.processor.processQueue();

    expect(spanAttributes().map((span) => [span.outcome, span.ran_in])).toEqual([
      ['failed:gave_up', 'headless'],
      ['waiting_for_review', 'app'],
    ]);
  });
});

describe('with Sentry throwing on every call', () => {
  it('still settles each capture, announces it, and writes the queue', async () => {
    const [ROUTINE, REVIEW, STALE, DOWN] = [2, 3, 4, 5].map((n) => `${n}`.repeat(8) + '-1111-4111-8111-111111111111');
    mockRules = [{ merchantKey: 'kedai abc', sourceApp: PACKAGE, walletId: 'w1', categoryId: 'c1' }];
    const { queue, processor } = launch();
    mockSentry.down = true;
    const { postAutoAddedNotification, postReviewNotification } = jest.requireMock(
      '@/lib/notifications/review-notification',
    );
    postAutoAddedNotification.mockClear();
    postReviewNotification.mockClear();

    const routine = alert({ id: ROUTINE });
    logged(routine);
    queue.enqueue(routine);
    mockExtract.mockResolvedValue(READ);
    await processor.processQueue();
    expect(queueState(queue, ROUTINE)).toEqual({ status: 'done', attempts: 0 });
    expect(logStatus(ROUTINE)).toBe('auto_added');
    expect(postAutoAddedNotification.mock.calls).toEqual([[ROUTINE]]);

    mockRules = [];
    queue.enqueue(alert({ id: REVIEW, notification: { ...alert().notification, id: REVIEW, text: 'Paid RM9.00 at KEDAI XYZ' } }));
    await processor.processQueue();
    expect(queueState(queue, REVIEW)).toEqual({ status: 'done', attempts: 0 });
    expect(postReviewNotification.mock.calls).toEqual([[REVIEW]]);

    queue.enqueue(alert({ id: STALE, createdAt: new Date(NOW - 8 * DAY).toISOString() }));
    queue.enqueue(alert({ id: DOWN }));
    mockExtract.mockResolvedValue(UNAVAILABLE);
    await processor.processQueue();
    expect([queueState(queue, STALE), queueState(queue, DOWN)]).toEqual([
      { status: 'gave_up', attempts: 1 },
      { status: 'pending', attempts: 0 },
    ]);
    expect(mockSpans).toEqual([]);
  });
});

describe('with Sentry throwing on every call', () => {
  it('still settles each capture, announces it, and writes the queue', async () => {
    const [ROUTINE, REVIEW, STALE, DOWN] = [2, 3, 4, 5].map((n) => `${n}`.repeat(8) + '-1111-4111-8111-111111111111');
    mockRules = [{ merchantKey: 'kedai abc', sourceApp: PACKAGE, walletId: 'w1', categoryId: 'c1' }];
    const { queue, processor } = launch();
    mockSentry.down = true;
    const { postAutoAddedNotification, postReviewNotification } = jest.requireMock(
      '@/lib/notifications/review-notification',
    );
    postAutoAddedNotification.mockClear();
    postReviewNotification.mockClear();

    const routine = alert({ id: ROUTINE });
    logged(routine);
    queue.enqueue(routine);
    mockExtract.mockResolvedValue(READ);
    await processor.processQueue();
    expect(queueState(queue, ROUTINE)).toEqual({ status: 'done', attempts: 0 });
    expect(logStatus(ROUTINE)).toBe('auto_added');
    expect(postAutoAddedNotification.mock.calls).toEqual([[ROUTINE]]);

    mockRules = [];
    queue.enqueue(alert({ id: REVIEW, notification: { ...alert().notification, id: REVIEW, text: 'Paid RM9.00 at KEDAI XYZ' } }));
    await processor.processQueue();
    expect(queueState(queue, REVIEW)).toEqual({ status: 'done', attempts: 0 });
    expect(postReviewNotification.mock.calls).toEqual([[REVIEW]]);

    queue.enqueue(alert({ id: STALE, createdAt: new Date(NOW - 8 * DAY).toISOString() }));
    queue.enqueue(alert({ id: DOWN }));
    mockExtract.mockResolvedValue(UNAVAILABLE);
    await processor.processQueue();
    expect([queueState(queue, STALE), queueState(queue, DOWN)]).toEqual([
      { status: 'gave_up', attempts: 1 },
      { status: 'pending', attempts: 0 },
    ]);
    expect(mockSpans).toEqual([]);
  });
});
