import { observable } from '@legendapp/state';
import type { OnboardingProgress } from '@repo/types';
import { act, renderHook } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { onboardingMMKV } from '@/lib/mmkv/onboarding';

import {
  clearGuide,
  currentGuide,
  loadGuide,
  markGuideStep,
  readCachedRecord,
  retryGuide,
  useGuideSettled,
} from '../guide-store';

const mockRecord = jest.fn<Promise<OnboardingProgress>, unknown[]>();

jest.mock('@/lib/store', () => {
  const { observable: make } = jest.requireActual('@legendapp/state');
  return {
    store: { recordOnboardingStep: (...mark: unknown[]) => mockRecord(...mark) },
    wallets$: make({}),
    transactions$: make({}),
  };
});
jest.mock('@/lib/store/helpers', () => ({
  getRecordValues: (obs$: { get: () => Record<string, unknown> }) => Object.values(obs$.get() ?? {}),
}));

const { wallets$, transactions$ } = jest.requireMock('@/lib/store') as {
  wallets$: ReturnType<typeof observable<Record<string, unknown>>>;
  transactions$: ReturnType<typeof observable<Record<string, unknown>>>;
};

const at = { at: '2026-12-08T01:00:00.000Z', platform: 'android' as const };
const USER = 'user-a';

/** A promise the test settles by hand, for a read still in flight. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  jest.replaceProperty(Platform, 'OS', 'android');
  clearGuide();
  mockRecord.mockReset();
  for (const key of onboardingMMKV.getAllKeys()) onboardingMMKV.remove(key);
  wallets$.set({});
  transactions$.set({});
});

describe('loading the guide', () => {
  it('is loading while the first read of an unknown account is out, then off for an old account', async () => {
    const read = deferred<OnboardingProgress>();
    mockRecord.mockReturnValue(read.promise);

    const loading = loadGuide(USER);
    expect(currentGuide()).toEqual({ kind: 'loading' });
    read.resolve({});
    await loading;

    expect(mockRecord).toHaveBeenCalledWith('signed_up');
    expect(currentGuide()).toEqual({ kind: 'off' });
    expect(readCachedRecord(USER)).toEqual({ progress: {}, pending: [] });
  });

  it('starts a new account at its wallet once the server stored signed_up', async () => {
    mockRecord.mockResolvedValue({ signed_up: at });

    await loadGuide(USER);

    expect(currentGuide()).toEqual({ kind: 'step', step: 'wallet_made' });
  });

  it('keeps the guide off when the server never stored signed_up, as for the pinned-clock e2e user', async () => {
    mockRecord.mockResolvedValue({});
    wallets$.set({ w1: { id: 'w1' } });
    transactions$.set({ t1: { id: 't1' } });

    await loadGuide(USER);

    expect(currentGuide()).toEqual({ kind: 'off' });
  });

  it('treats a failed read with nothing cached as unknown, so the guide stays off', async () => {
    mockRecord.mockRejectedValue(new Error('offline'));

    await loadGuide(USER);

    expect(currentGuide()).toEqual({ kind: 'off' });
  });

  it('starts from the cached record at once, and keeps it when the read fails', async () => {
    mockRecord.mockResolvedValue({ signed_up: at, finished: at });
    await loadGuide(USER);
    expect(currentGuide()).toEqual({ kind: 'off' });

    clearGuide();
    const read = deferred<OnboardingProgress>();
    mockRecord.mockReturnValue(read.promise);
    const loading = loadGuide(USER);
    expect(currentGuide()).toEqual({ kind: 'off' });
    read.reject(new Error('offline'));
    await loading;

    expect(currentGuide()).toEqual({ kind: 'off' });
  });

  it('resumes mid-guide from the cache while the read is out', async () => {
    mockRecord.mockResolvedValue({ signed_up: at, wallet_made: at, first_entry: at });
    await loadGuide(USER);
    clearGuide();

    mockRecord.mockReturnValue(new Promise(() => {}));
    void loadGuide(USER);

    expect(currentGuide()).toEqual({ kind: 'step', step: 'alerts' });
  });

  it('reads again on retry after a failed read', async () => {
    mockRecord.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ signed_up: at });
    await loadGuide(USER);
    expect(currentGuide()).toEqual({ kind: 'off' });

    retryGuide();
    await flush();

    expect(currentGuide()).toEqual({ kind: 'step', step: 'wallet_made' });
  });

  it("drops a read that lands after sign-out, so it never becomes the next account's", async () => {
    const read = deferred<OnboardingProgress>();
    mockRecord.mockReturnValue(read.promise);

    const loading = loadGuide(USER);
    clearGuide();
    read.resolve({ signed_up: at });
    await loading;

    expect(currentGuide()).toEqual({ kind: 'off' });
    expect(readCachedRecord(USER)).toBeNull();
  });
});

describe('marking steps', () => {
  const walked = { signed_up: at, wallet_made: at, first_entry: at, alerts: { ...at, outcome: 'skipped' as const } };

  it('moves on at once and keeps a mark the server never answered', async () => {
    mockRecord.mockResolvedValueOnce(walked).mockRejectedValue(new Error('offline'));
    await loadGuide(USER);
    expect(currentGuide()).toEqual({ kind: 'step', step: 'tour_activity' });

    markGuideStep('tour_activity');
    await flush();

    expect(currentGuide()).toEqual({ kind: 'step', step: 'tour_budget' });
    expect(readCachedRecord(USER)?.pending.map((p) => p.mark)).toEqual([['tour_activity']]);
  });

  it('sends a kept mark again on the next launch, then forgets it', async () => {
    mockRecord.mockResolvedValueOnce(walked).mockRejectedValue(new Error('offline'));
    await loadGuide(USER);
    markGuideStep('tour_activity');
    await flush();
    clearGuide();

    mockRecord.mockReset();
    mockRecord
      .mockResolvedValueOnce(walked)
      .mockResolvedValueOnce({ ...walked, tour_activity: at });
    await loadGuide(USER);

    expect(mockRecord.mock.calls).toEqual([['signed_up'], ['tour_activity']]);
    expect(readCachedRecord(USER)?.pending).toEqual([]);
    expect(currentGuide()).toEqual({ kind: 'step', step: 'tour_budget' });
  });

  it('keeps the first answer to a step, as the server does', async () => {
    mockRecord.mockResolvedValueOnce({ signed_up: at, wallet_made: at, first_entry: at }).mockRejectedValue(new Error('offline'));
    await loadGuide(USER);

    markGuideStep('alerts', 'done');
    markGuideStep('alerts', 'skipped');
    await flush();

    expect(currentGuide()).toEqual({ kind: 'step', step: 'battery' });
  });

  it('returns the same guide object while the step is unchanged', async () => {
    mockRecord.mockResolvedValue({ signed_up: at, wallet_made: at });
    await loadGuide(USER);
    const before = currentGuide();

    wallets$.set({ w1: { id: 'w1' }, w2: { id: 'w2' } });

    expect(currentGuide()).toBe(before);
  });
});

describe('waiting to ask for system prompts', () => {
  it('holds on a cold start mid-guide, before the loader has run and while it reads', async () => {
    mockRecord.mockResolvedValue({ signed_up: at, wallet_made: at, first_entry: at });
    await loadGuide(USER);
    clearGuide();
    mockRecord.mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useGuideSettled());
    expect(result.current).toBe(false);

    await act(async () => {
      void loadGuide(USER);
    });
    expect(result.current).toBe(false);
  });

  it('holds on a cold start of a new account whose first read failed', async () => {
    mockRecord.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useGuideSettled());

    await act(() => loadGuide(USER));

    expect(result.current).toBe(false);
  });

  it('asks at once for an account that finished the guide before this launch', async () => {
    mockRecord.mockResolvedValue({ signed_up: at, finished: at });
    const { result } = renderHook(() => useGuideSettled());
    expect(result.current).toBe(false);

    await act(() => loadGuide(USER));

    expect(result.current).toBe(true);
  });
});
