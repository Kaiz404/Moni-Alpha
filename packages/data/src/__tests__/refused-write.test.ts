import { observe, syncState } from '@legendapp/state';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { memoryPersist } from '../persist';
import { createMoniStore } from '../store';
import { fakeSupabase } from './fake-supabase';

const { server, supabase } = fakeSupabase();
const store = createMoniStore({ supabase, persist: memoryPersist(), uuid: () => 'generated-id', platform: 'android' });

const expense = (id: string, amount: number) => ({
  id,
  user_id: 'user-1',
  wallet_id: 'w1',
  amount,
  currency: 'MYR',
  type: 'expense' as const,
  deleted: false,
});
const saved = () => server.tables.get('transactions')?.map((row) => [row.id, row.amount]) ?? [];
const checkViolation = { message: 'new row violates check constraint "transactions_amount_check"', code: '23514', status: 400 };

beforeAll(async () => {
  store.all.forEach((obs$) => observe(() => obs$.get()));
  store.authReady$.set(true);
  server.tables.set('transactions', []);
  await store.enableStoreSync({ fullReset: true });
});

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  server.tables.set('transactions', []);
});

afterEach(() => {
  server.fail = null;
  vi.restoreAllMocks();
});

describe('a write Supabase refuses', () => {
  it('stays counted as unsent and refused, through a successful pull', async () => {
    server.fail = (call) => (call === 'insert transactions' ? checkViolation : null);
    store.transactions$['refused']!.set(expense('refused', -5));
    await vi.waitFor(() => expect(store.refusedWrites$.peek()).toBe(1));

    await syncState(store.transactions$).sync();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(syncState(store.transactions$).error.peek()).toBeUndefined();
    expect(saved()).toEqual([]);
    expect(store.unsentWrites$.peek()).toBe(1);
    expect(store.refusedWrites$.peek()).toBe(1);
  });

  it('stops counting once a later write to the row lands', async () => {
    server.fail = (call) => (call === 'insert transactions' ? checkViolation : null);
    store.transactions$['fixed']!.set(expense('fixed', -5));
    await vi.waitFor(() => expect(store.refusedWrites$.peek()).toBe(2));

    server.fail = null;
    store.transactions$['fixed']!.amount.set(5);
    await vi.waitFor(() => expect(saved()).toEqual([['fixed', 5]]));

    expect(store.refusedWrites$.peek()).toBe(1);
    expect(store.unsentWrites$.peek()).toBe(1);
  });
});
