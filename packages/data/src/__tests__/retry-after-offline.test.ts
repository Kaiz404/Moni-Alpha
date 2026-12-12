import { observe, syncState } from '@legendapp/state';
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
  store.retryWrites();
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
    expect(store.unsentWrites$.peek()).toBe(1);
    expect(store.refusedWrites$.peek()).toBe(0);

    await syncState(store.transactions$).sync();
    await vi.advanceTimersByTimeAsync(100);
    expect(syncState(store.transactions$).error.peek()).toBeUndefined();
    expect(saved()).toEqual([]);
    expect(store.unsentWrites$.peek()).toBe(1);
  });

  it('goes out at once on retryWrites, not at its next attempt minutes later', async () => {
    await addOffline('retried-expense', 5 * 60_000);
    server.offline = false;

    store.retryWrites();
    await vi.advanceTimersByTimeAsync(100);

    expect(saved()).toEqual(['retried-expense']);
    expect(store.unsentWrites$.peek()).toBe(0);
    expect(syncState(store.transactions$).numPendingSets.peek()).toBe(0);
  });

  it('stays unsent when retryWrites finds the network still down', async () => {
    await addOffline('still-offline', 60_000);

    store.retryWrites();
    await vi.advanceTimersByTimeAsync(100);

    expect(saved()).toEqual([]);
    expect(store.unsentWrites$.peek()).toBe(1);
  });
});
