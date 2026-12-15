import { observe } from '@legendapp/state';
import { SYNCED_TABLES } from '@repo/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { memoryPersist, type MoniPersist } from '../persist';
import { createMoniStore } from '../store';
import { fakeSupabase } from './fake-supabase';

const noAnswer = { message: 'Network request failed', code: undefined, status: 0 };

/** A launch of the app on `persist`, whose transactions pulls get no answer while `lost` says `no answer`, or hang while it says `hang`. */
async function launch(persist: MoniPersist, lost: () => 'no answer' | 'hang' | null) {
  const { server, supabase } = fakeSupabase();
  for (const table of SYNCED_TABLES) server.tables.set(table, []);
  server.tables.set('wallets', [{ id: 'w1', user_id: 'user-1', name: 'Cash', currency: 'MYR', deleted: false }]);
  server.tables.set('transactions', [{ id: 't1', user_id: 'user-1', wallet_id: 'w1', amount: '12.00', type: 'expense', deleted: false }]);
  server.fail = (call) => (lost() === 'no answer' && call.startsWith('list transactions') ? noAnswer : null);
  server.latency = (call) => (lost() === 'hang' && call.startsWith('list transactions') ? Infinity : 0);
  const store = createMoniStore({ supabase, persist, uuid: () => 'generated-id', platform: 'android' });
  store.all.forEach((obs$) => observe(() => obs$.get()));
  store.authReady$.set(true);
  void store.enableStoreSync({ fullReset: true });
  await vi.advanceTimersByTimeAsync(100);
  return store;
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a transactions pull with no answer on a first sign-in, when no pull has reached this device', () => {
  it.each(['no answer', 'hang'] as const)('is out for 10 s, then lost (%s)', async (how) => {
    const store = await launch(memoryPersist(), () => how);
    expect(store.firstPull('wallets')).toBe('landed');
    expect(store.firstPull('transactions')).toBe('out');

    await vi.advanceTimersByTimeAsync(9_800);
    expect(store.firstPull('transactions')).toBe('out');

    await vi.advanceTimersByTimeAsync(200);
    expect(store.firstPull('transactions')).toBe('lost');
  });

  it('lands once the network answers, after it was lost', async () => {
    let state: 'no answer' | null = 'no answer';
    const store = await launch(memoryPersist(), () => state);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(store.firstPull('transactions')).toBe('lost');

    state = null;
    await store.retryNow();
    await vi.advanceTimersByTimeAsync(100);
    expect(store.firstPull('transactions')).toBe('landed');
    expect(Object.keys(store.transactions$.peek() ?? {})).toEqual(['t1']);
  });
});

describe('a transactions pull with no answer on a later launch', () => {
  it('is unanswered over what the earlier pull left, and never lost', async () => {
    const persist = memoryPersist();
    let state: 'no answer' | null = null;
    const first = await launch(persist, () => state);
    expect(first.firstPull('transactions')).toBe('landed');

    state = 'no answer';
    const later = await launch(persist, () => state);
    expect(later.firstPull('transactions')).toBe('unanswered');
    await vi.advanceTimersByTimeAsync(10_000);
    expect(later.firstPull('transactions')).toBe('unanswered');
  });
});
