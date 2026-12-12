import { observe } from '@legendapp/state';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { memoryPersist } from '../persist';
import { createMoniStore } from '../store';
import { fakeSupabase } from './fake-supabase';

const { server, supabase } = fakeSupabase();
const store = createMoniStore({ supabase, persist: memoryPersist(), uuid: () => 'generated-id', platform: 'android' });

const expense = (id: string) => ({
  id,
  user_id: 'user-1',
  wallet_id: 'w1',
  amount: 7.77,
  currency: 'MYR',
  type: 'expense' as const,
  deleted: false,
});
const saved = () => server.tables.get('transactions')?.map((row) => row.id) ?? [];

/** The first `count` inserts never reach the server and never get an answer; later ones land. */
function hangFirstInserts(count: number) {
  let sent = 0;
  server.latency = (call) => (call === 'insert transactions' && (sent += 1) <= count ? Infinity : 0);
}

beforeAll(async () => {
  store.all.forEach((obs$) => observe(() => obs$.get()));
  store.authReady$.set(true);
  server.tables.set('transactions', []);
  await store.enableStoreSync({ fullReset: true });
});

beforeEach(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.useFakeTimers();
  store.wake();
  await vi.advanceTimersByTimeAsync(100);
  server.tables.set('transactions', []);
});

afterEach(() => {
  server.offline = false;
  server.latency = null;
  server.fail = null;
  server.jwtExpired = false;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a write whose request never gets an answer', () => {
  it('is sent again at once on Retry, not left waiting on the dead request', async () => {
    hangFirstInserts(1);
    store.transactions$['hung-retry']!.set(expense('hung-retry'));
    await vi.advanceTimersByTimeAsync(1_000);
    expect(saved()).toEqual([]);

    store.wake();
    await vi.advanceTimersByTimeAsync(100);

    expect(saved()).toEqual(['hung-retry']);
    expect(store.writes$.peek()).toEqual({ waiting: 0, refused: 0 });
  });

  it('gives up on the request after a while and sends it again on its own', async () => {
    hangFirstInserts(1);
    store.transactions$['hung-alone']!.set(expense('hung-alone'));

    await vi.advanceTimersByTimeAsync(2 * 60_000);

    expect(saved()).toEqual(['hung-alone']);
    expect(store.writes$.peek()).toEqual({ waiting: 0, refused: 0 });
  });
});

describe('a write that gets an answer Supabase did not decide', () => {
  it('keeps trying through a proxy page and lands once the network clears', async () => {
    let attempts = 0;
    server.fail = (call) =>
      call === 'insert transactions' && (attempts += 1) <= 2 ? { message: '<html><body>Sign in to the Wi-Fi</body></html>', status: 403 } : null;
    store.transactions$['behind-proxy']!.set(expense('behind-proxy'));
    await vi.advanceTimersByTimeAsync(1_500);
    expect(store.writes$.refused.peek()).toBe(0);

    await vi.advanceTimersByTimeAsync(10_000);

    expect(saved()).toEqual(['behind-proxy']);
    expect(store.writes$.peek()).toEqual({ waiting: 0, refused: 0 });
  });

  it('is not refused when its earlier attempt landed and the look-up of that row gets no answer', async () => {
    server.tables.set('transactions', [expense('landed-before')]);
    let lookups = 0;
    server.fail = (call) => (call === 'list transactions' && (lookups += 1) === 1 ? { message: 'TypeError: Network request failed', status: 0 } : null);
    store.transactions$['landed-before']!.set(expense('landed-before'));
    await vi.advanceTimersByTimeAsync(5_000);

    expect(store.writes$.refused.peek()).toBe(0);
    expect(store.writes$.peek()).toEqual({ waiting: 0, refused: 0 });
  });
});

describe('a write sent with a session the server says has expired', () => {
  it('refreshes the session and lands, rather than sending the same token forever', async () => {
    server.jwtExpired = true;
    store.transactions$['expired-token']!.set(expense('expired-token'));

    await vi.advanceTimersByTimeAsync(10_000);

    expect(saved()).toEqual(['expired-token']);
    expect(store.writes$.peek()).toEqual({ waiting: 0, refused: 0 });
  });

  it('refreshes and lands when the request went out without a session and row-level security answered 401', async () => {
    let attempts = 0;
    server.fail = (call) =>
      call === 'insert transactions' && (attempts += 1) === 1 ? { message: 'new row violates row-level security policy', code: '42501', status: 401 } : null;
    server.calls.length = 0;
    store.transactions$['sent-as-anon']!.set(expense('sent-as-anon'));

    await vi.advanceTimersByTimeAsync(10_000);

    expect(saved()).toEqual(['sent-as-anon']);
    expect(server.calls.filter((call) => call === 'refresh session')).toEqual(['refresh session']);
    expect(store.writes$.peek()).toEqual({ waiting: 0, refused: 0 });
  });
});
