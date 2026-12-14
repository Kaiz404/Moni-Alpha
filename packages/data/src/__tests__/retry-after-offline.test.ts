import { observe, syncState } from '@legendapp/state';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { memoryPersist } from '../persist';
import { createMoniStore } from '../store';
import { fakeSupabase } from './fake-supabase';
import { killablePersist } from './killable-persist';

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

async function addOffline(id: string, offlineFor: number) {
  server.offline = true;
  store.transactions$[id]!.set(expense(id));
  await vi.advanceTimersByTimeAsync(offlineFor);
}

beforeAll(async () => {
  store.all.forEach((obs$) => observe(() => obs$.get()));
  store.authReady$.set(true);
  server.tables.set('transactions', []);
  await store.enableStoreSync({ fullReset: true });
});

beforeEach(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  // The write's own backoff waits real seconds, up to minutes; this clock runs it without the wait.
  vi.useFakeTimers();
  store.wake();
  await vi.advanceTimersByTimeAsync(100);
  server.tables.set('transactions', []);
});

afterEach(() => {
  server.offline = false;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('an expense added offline', () => {
  it('stays counted as unsent, through a successful pull, until it reaches the server', async () => {
    await addOffline('offline-expense', 5 * 60_000);
    expect(store.writes$.peek()).toEqual({ waiting: 1, refused: 0 });

    await syncState(store.transactions$).sync();
    await vi.advanceTimersByTimeAsync(100);
    expect(syncState(store.transactions$).error.peek()).toBeUndefined();
    expect(saved()).toEqual([]);
    expect(store.writes$.peek()).toEqual({ waiting: 1, refused: 0 });
  });

  it('goes out at once when the network is back, not at its next attempt minutes later', async () => {
    await addOffline('retried-expense', 5 * 60_000);
    server.offline = false;

    store.wake();
    await vi.advanceTimersByTimeAsync(100);

    expect(saved()).toEqual(['retried-expense']);
    expect(store.writes$.peek()).toEqual({ waiting: 0, refused: 0 });
    expect(syncState(store.transactions$).numPendingSets.peek()).toBe(0);
  });

  it('stays unsent when a wake finds the network still down', async () => {
    await addOffline('still-offline', 60_000);

    store.wake();
    await vi.advanceTimersByTimeAsync(100);

    expect(saved()).toEqual([]);
    expect(store.writes$.peek()).toEqual({ waiting: 1, refused: 0 });
  });
});

describe('an expense still unsent when the app is killed and opened again', () => {
  it('stays on the phone through the launch pull, which lands before the expense does', async () => {
    vi.useRealTimers();
    const soon = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    const { server: cloud, supabase: client } = fakeSupabase();
    cloud.tables.set('transactions', [{ ...expense('landed'), created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z' }]);
    const device = killablePersist();
    const launch = (persist: typeof device.disk) => {
      const launched = createMoniStore({ supabase: client, persist, uuid: () => 'generated-id', platform: 'android' });
      launched.all.forEach((obs$) => observe(() => obs$.get()));
      launched.authReady$.set(true);
      return launched;
    };
    const first = launch(device.persist);
    await first.enableStoreSync({ fullReset: true });
    await soon(50);
    cloud.offline = true;
    first.transactions$['unsent']!.set(expense('unsent'));
    await soon(50);
    device.kill();
    await first.clearStore();

    cloud.offline = false;
    cloud.latency = (call) => (call.startsWith('insert ') ? 100 : 0);
    const reopened = launch(device.disk);
    const shown = new Set<string>();
    observe(() => shown.add(Object.keys(reopened.transactions$.get() ?? {}).sort().join(' ')));
    await reopened.enableStoreSync({ fullReset: true });
    await soon(300);

    expect(cloud.tables.get('transactions')?.map((row) => row.id)).toEqual(['landed', 'unsent']);
    expect([...shown]).toEqual(['landed unsent']);
  });
});

describe('the launch pull, which leaves the phone holding what the server holds', () => {
  const soon = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const stamped = (id: string) => ({ ...expense(id), created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z' });
  function launch(client: ReturnType<typeof fakeSupabase>['supabase'], persist = memoryPersist()) {
    const launched = createMoniStore({ supabase: client, persist, uuid: () => 'generated-id', platform: 'android' });
    launched.all.forEach((obs$) => observe(() => obs$.get()));
    launched.authReady$.set(true);
    const shown: string[] = [];
    observe(() => shown.push(Object.keys(launched.transactions$.get() ?? {}).sort().join(' ')));
    return { launched, shown };
  }

  it('keeps an expense added while it runs, and sends it', async () => {
    vi.useRealTimers();
    const { server: cloud, supabase: client } = fakeSupabase();
    cloud.tables.set('transactions', [stamped('landed')]);
    const disk = memoryPersist();
    await launch(client, disk).launched.enableStoreSync({ fullReset: true });
    await soon(50);

    cloud.latency = (call) => (call.startsWith('list ') ? 100 : 400);
    const { launched, shown } = launch(client, disk);
    const pulled = launched.enableStoreSync({ fullReset: true });
    await soon(20);
    launched.transactions$['mid-pull']!.set(expense('mid-pull'));
    await pulled;
    await soon(800);

    expect(cloud.tables.get('transactions')?.map((row) => row.id)).toEqual(['landed', 'mid-pull']);
    expect(shown.filter((rows, at) => rows !== shown[at - 1])).toEqual(['landed', 'landed mid-pull']);
  });

  it('keeps an expense from before the launch that lands after the pull read the table and before its answer is back', async () => {
    vi.useRealTimers();
    const { server: cloud, supabase: client } = fakeSupabase();
    cloud.tables.set('transactions', [stamped('landed')]);
    const device = killablePersist();
    const first = launch(client, device.persist).launched;
    await first.enableStoreSync({ fullReset: true });
    await soon(50);
    cloud.offline = true;
    first.transactions$['an-unsent']!.set(expense('an-unsent'));
    await soon(50);
    device.kill();
    await first.clearStore();

    cloud.offline = false;
    cloud.answerLag = (call) => (call.startsWith('list ') ? 100 : 0);
    cloud.latency = (call) => (call.startsWith('insert ') ? 50 : 0);
    const { launched, shown } = launch(client, device.disk);
    await launched.enableStoreSync({ fullReset: true });
    await soon(800);

    expect(cloud.tables.get('transactions')?.map((row) => row.id)).toEqual(['landed', 'an-unsent']);
    expect([...new Set(shown)]).toEqual(['an-unsent landed']);
  });

  it('drops a row the server no longer holds, even beside a write the server refused', async () => {
    vi.useRealTimers();
    const { server: cloud, supabase: client } = fakeSupabase();
    cloud.tables.set('transactions', [stamped('gone'), stamped('kept')]);
    cloud.fail = (call) => (call === 'insert transactions' ? { message: 'new row violates row-level security policy', code: '42501', status: 403 } : null);
    const disk = memoryPersist();
    const first = launch(client, disk).launched;
    await first.enableStoreSync({ fullReset: true });
    await soon(50);
    first.transactions$['refused']!.set(expense('refused'));
    await soon(50);
    expect(first.writes$.refused.peek()).toBe(1);

    cloud.tables.set('transactions', [stamped('kept')]);
    const { launched } = launch(client, disk);
    await launched.enableStoreSync({ fullReset: true });
    await soon(200);

    expect(Object.keys(launched.transactions$.peek() ?? {}).sort()).toEqual(['kept', 'refused']);
  });
});
