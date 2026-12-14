import { observe, syncState } from '@legendapp/state';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { memoryPersist } from '../persist';
import { createMoniStore } from '../store';
import { fakeSupabase } from './fake-supabase';

const expense = { id: 'on-server', user_id: 'user-1', wallet_id: 'w1', amount: 7.77, currency: 'MYR', type: 'expense', deleted: false };

/** A store whose pulls of transactions as it opens never get an answer, as on a connection that died mid-request. */
async function storeWithStuckPull() {
  const { server, supabase } = fakeSupabase();
  server.tables.set('transactions', [expense]);
  let stuck = true;
  server.latency = (call) => (stuck && call.startsWith('list transactions') ? Infinity : 0);
  const store = createMoniStore({ supabase, persist: memoryPersist(), uuid: () => 'generated-id', platform: 'android' });
  store.all.forEach((obs$) => observe(() => obs$.get()));
  store.authReady$.set(true);
  void store.enableStoreSync({ fullReset: true });
  await vi.advanceTimersByTimeAsync(1_000);
  stuck = false;
  return store;
}

const held = (store: Awaited<ReturnType<typeof storeWithStuckPull>>) => Object.keys(store.transactions$.peek() ?? {});

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a pull whose request never gets an answer', () => {
  it.each(['wake', 'retryNow'] as const)('is dropped on %s (the network coming back, Retry), and the pull runs again', async (how) => {
    const store = await storeWithStuckPull();
    expect(held(store)).toEqual([]);

    void store[how]();
    await vi.advanceTimersByTimeAsync(5_000);

    expect(held(store)).toEqual(['on-server']);
    expect(syncState(store.transactions$).error.peek()).toBeUndefined();
  });

  it('gives up on the request after a while and runs again on its own', async () => {
    const store = await storeWithStuckPull();

    await vi.advanceTimersByTimeAsync(2 * 60_000);

    expect(held(store)).toEqual(['on-server']);
  });
});
