import { observe, syncState } from '@legendapp/state';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { memoryPersist } from '../persist';
import { createMoniStore } from '../store';
import { fakeSupabase } from './fake-supabase';

const expense = (id: string, amount: number) => ({
  id,
  user_id: 'user-1',
  wallet_id: 'w1',
  amount,
  currency: 'MYR',
  type: 'expense' as const,
  deleted: false,
});
const checkViolation = { message: 'new row violates check constraint "transactions_amount_check"', code: '23514', status: 400 };

async function openStore() {
  const { server, supabase } = fakeSupabase();
  server.tables.set('transactions', []);
  server.fail = (call) => (call === 'insert transactions' ? checkViolation : null);
  const store = createMoniStore({ supabase, persist: memoryPersist(), uuid: () => 'generated-id', platform: 'android' });
  store.all.forEach((obs$) => observe(() => obs$.get()));
  store.authReady$.set(true);
  await store.enableStoreSync({ fullReset: true });
  const saved = () => server.tables.get('transactions')?.map((row) => [row.id, row.amount]) ?? [];
  return { server, store, saved };
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a write Supabase refuses', () => {
  it('stays counted as refused, through a successful pull, and says so once', async () => {
    const { store, saved } = await openStore();
    const refusals = vi.fn();
    store.onWriteRefused(refusals);
    store.transactions$['refused']!.set(expense('refused', -5));
    await vi.waitFor(() => expect(store.writes$.refused.peek()).toBe(1));

    await syncState(store.transactions$).sync();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(syncState(store.transactions$).error.peek()).toBeUndefined();
    expect(saved()).toEqual([]);
    expect(store.writes$.peek()).toEqual({ waiting: 0, refused: 1 });
    expect(refusals).toHaveBeenCalledTimes(1);
  });

  it('stops counting once a later write to the row lands', async () => {
    const { server, store, saved } = await openStore();
    store.transactions$['fixed']!.set(expense('fixed', -5));
    await vi.waitFor(() => expect(store.writes$.refused.peek()).toBe(1));

    server.fail = null;
    store.transactions$['fixed']!.amount.set(5);
    await vi.waitFor(() => expect(saved()).toEqual([['fixed', 5]]));

    expect(store.writes$.peek()).toEqual({ waiting: 0, refused: 0 });
  });
});
