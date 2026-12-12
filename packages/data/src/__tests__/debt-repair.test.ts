import { observe } from '@legendapp/state';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { repairDebtMirrors } from '../debt-repair';
import { memoryPersist } from '../persist';
import { createMoniStore } from '../store';
import { fakeSupabase } from './fake-supabase';

const debt = { id: 'd1', user_id: 'user-1', direction: 'owed_to_me', currency: 'MYR', counterparty_name: 'Aina', status: 'open', deleted: false };
const entry = (id: string, cash: string) => ({
  id,
  user_id: 'user-1',
  debt_id: 'd1',
  kind: 'principal',
  amount: 20,
  activity_date: '2026-12-01',
  wallet_id: 'w1',
  cash_transaction_id: cash,
  note: null,
  deleted: false,
});
const cashRow = { user_id: 'user-1', wallet_id: 'w1', amount: 20, currency: 'MYR', type: 'expense', debt_activity_id: 'a1' };

/** A fresh device signing in to an account with debts, whose pull of transactions answers `lag` ms late. */
async function freshDevice(lag: number) {
  const { server, supabase } = fakeSupabase();
  server.tables.set('debts', [debt]);
  server.tables.set('debt_activities', [entry('a1', 't1'), entry('a2', 't2'), entry('a3', 't3')]);
  server.tables.set('transactions', [
    { ...cashRow, id: 't1', notes: 'edited on the web', transaction_date: '2026-12-02', updated_at: '2026-12-02T00:00:00.000Z', deleted: false },
    { ...cashRow, id: 't2', debt_activity_id: 'a2', transaction_date: '2026-12-01', updated_at: '2026-12-03T00:00:00.000Z', deleted: true },
  ]);
  server.answerLag = (call) => (call.startsWith('list transactions') ? lag : 0);
  const store = createMoniStore({ supabase, persist: memoryPersist(), uuid: () => 'generated-id', platform: 'android' });
  store.all.forEach((obs$) => observe(() => obs$.get()));
  store.authReady$.set(true);
  void store.enableStoreSync({ fullReset: true });
  await vi.advanceTimersByTimeAsync(100);
  return { server, store, before: structuredClone(server.tables.get('transactions')) };
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the debt cash-row repair on a fresh device', () => {
  it('waits for the transactions pull, then makes only the row the server never had', async () => {
    const { server, store, before } = await freshDevice(5_000);

    const repaired = repairDebtMirrors(store);
    await vi.advanceTimersByTimeAsync(30_000);

    expect(await repaired).toBe(1);
    expect(server.clashes).toEqual([]);
    expect(server.inserted).toEqual(['transactions t3']);
    expect(server.tables.get('transactions')?.slice(0, 2)).toEqual(before);
  });

  it('plans nothing while the transactions pull has no answer, and repairs once a later pull lands', async () => {
    const { server, store, before } = await freshDevice(Infinity);

    const repaired = repairDebtMirrors(store);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(server.inserted).toEqual([]);

    server.answerLag = null;
    store.wake();
    await vi.advanceTimersByTimeAsync(30_000);

    expect(await repaired).toBe(1);
    expect(server.clashes).toEqual([]);
    expect(server.inserted).toEqual(['transactions t3']);
    expect(server.tables.get('transactions')?.slice(0, 2)).toEqual(before);
  });
});
