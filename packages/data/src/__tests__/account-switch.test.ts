import { observe } from '@legendapp/state';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { memoryPersist } from '../persist';
import { createMoniStore } from '../store';
import { fakeSupabase } from './fake-supabase';
import { killablePersist } from './killable-persist';

const wallet = { id: 'new-wallet', user_id: 'user-a', name: 'Cash', type: 'cash' as const, color: '#FB7F77', icon: 'wallet', currency: 'MYR', deleted: false };
const expense = (id: string, walletId: string) => ({
  id,
  user_id: 'user-a',
  wallet_id: walletId,
  amount: 7.77,
  currency: 'MYR',
  type: 'expense' as const,
  deleted: false,
});

function phone(persist = memoryPersist()) {
  const { server, supabase } = fakeSupabase();
  server.userId = 'user-a';
  server.tables.set('wallets', []);
  server.tables.set('transactions', []);
  const launch = (disk = persist) => {
    const store = createMoniStore({ supabase, persist: disk, uuid: () => 'generated-id', platform: 'android' });
    store.all.forEach((obs$) => observe(() => obs$.get()));
    store.authReady$.set(true);
    return store;
  };
  return { server, launch };
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a write still queued when its account signs out', () => {
  it('is not sent under the account that signs in next, though it waited behind another write', async () => {
    const { server, launch } = phone();
    const store = launch();
    await store.enableStoreSync({ fullReset: true });
    server.offline = true;
    store.wallets$['new-wallet']!.set(wallet);
    store.transactions$['in-new-wallet']!.set(expense('in-new-wallet', 'new-wallet'));
    await vi.advanceTimersByTimeAsync(5_000);
    expect(store.writes$.peek()).toEqual({ waiting: 1, refused: 0 });

    await store.clearStore();
    await vi.advanceTimersByTimeAsync(100);
    server.userId = 'user-b';
    server.offline = false;
    store.authReady$.set(true);
    await vi.advanceTimersByTimeAsync(10 * 60_000);

    expect(server.inserted).toEqual([]);
    expect(store.writes$.peek()).toEqual({ waiting: 0, refused: 0 });
  });
});

describe('a session that ended without Sign out, with a write still unsent', () => {
  it("leaves nothing of that account on the phone or the server when another signs in", async () => {
    const device = killablePersist();
    const { server, launch } = phone(device.persist);
    const first = launch();
    await first.enableStoreSync({ fullReset: true });
    server.offline = true;
    first.transactions$['a-unsent']!.set(expense('a-unsent', 'w1'));
    await vi.advanceTimersByTimeAsync(5_000);
    device.kill();
    await first.clearStore();

    server.userId = 'user-b';
    server.offline = false;
    const second = launch(device.disk);
    await second.enableStoreSync({ fullReset: true });
    await vi.advanceTimersByTimeAsync(10 * 60_000);

    expect(Object.keys(second.transactions$.peek() ?? {})).toEqual([]);
    expect(server.inserted).toEqual([]);
  });

  it('keeps the unsent write and sends it when the same account signs in again', async () => {
    const device = killablePersist();
    const { server, launch } = phone(device.persist);
    const first = launch();
    await first.enableStoreSync({ fullReset: true });
    server.offline = true;
    first.transactions$['a-unsent']!.set(expense('a-unsent', 'w1'));
    await vi.advanceTimersByTimeAsync(5_000);
    device.kill();
    await first.clearStore();

    server.offline = false;
    const second = launch(device.disk);
    await second.enableStoreSync({ fullReset: true });
    await vi.advanceTimersByTimeAsync(10 * 60_000);

    expect(Object.keys(second.transactions$.peek() ?? {})).toEqual(['a-unsent']);
    expect(server.inserted).toEqual(['transactions a-unsent']);
  });
});
