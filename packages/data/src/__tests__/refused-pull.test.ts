import { observe } from '@legendapp/state';
import { SYNCED_TABLES } from '@repo/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { memoryPersist } from '../persist';
import { createMoniStore } from '../store';
import { fakeSupabase } from './fake-supabase';

const denied = { message: 'permission denied for table wallets', code: '42501', status: 403 };
const expense = { id: 't1', user_id: 'user-1', wallet_id: 'w1', amount: -5, currency: 'MYR', type: 'expense' as const, deleted: false };

async function openStore(refuse: (call: string) => boolean) {
  const { server, supabase } = fakeSupabase();
  for (const table of SYNCED_TABLES) server.tables.set(table, []);
  server.tables.set('wallets', [{ id: 'w1', user_id: 'user-1', name: 'Cash', currency: 'MYR', deleted: false }]);
  server.fail = (call) => (refuse(call) ? denied : null);
  const store = createMoniStore({ supabase, persist: memoryPersist(), uuid: () => 'generated-id', platform: 'android' });
  store.all.forEach((obs$) => observe(() => obs$.get()));
  store.authReady$.set(true);
  await store.enableStoreSync({ fullReset: true });
  return { server, store };
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a pull Supabase refuses', () => {
  it('is counted for its own table, whichever table it is, until a later pull lands', async () => {
    const { server, store } = await openStore((call) => call.startsWith('list wallets'));
    await vi.waitFor(() => expect(store.refusedPulls$.peek()).toMatchObject({ wallets: true, transactions: false }));
    expect(store.firstPull('wallets')).toBe('refused');

    server.fail = null;
    await store.retryNow();
    await vi.waitFor(() => expect(store.refusedPulls$.wallets.peek()).toBe(false));
    expect(store.firstPull('wallets')).toBe('landed');
  });

  it('is not what a refused write is', async () => {
    const { store } = await openStore((call) => call === 'insert transactions');
    store.transactions$['t1']!.set(expense);
    await vi.waitFor(() => expect(store.writes$.refused.peek()).toBe(1));

    expect(Object.values(store.refusedPulls$.peek()).some(Boolean)).toBe(false);
  });
});
