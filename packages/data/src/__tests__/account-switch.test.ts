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
    await store.startSync({ fullReset: true });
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
  /** The phone after account A's app was killed offline with one expense unsent. */
  async function leftByAccountA() {
    const device = killablePersist();
    const { server, launch } = phone(device.persist);
    const first = launch();
    await first.startSync({ fullReset: true });
    server.offline = true;
    first.transactions$['a-unsent']!.set(expense('a-unsent', 'w1'));
    await vi.advanceTimersByTimeAsync(5_000);
    device.kill();
    await first.clearStore();
    server.offline = false;
    // Reading the session from the device's storage takes a moment, in which nothing may be sent.
    server.sessionLag = 50;
    server.calls.length = 0;
    return { server, reopen: () => launch(device.disk) };
  }

  it('leaves nothing of that account on the phone or the server when another signs in, after the platform clean-up', async () => {
    const { server, reopen } = await leftByAccountA();
    server.userId = 'user-b';
    const second = reopen();
    const cleaned: string[] = [];
    const started = second.startSync({ fullReset: true }, { beforeClear: () => void cleaned.push(Object.keys(second.transactions$.peek() ?? {}).join()) });
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    await started;

    expect(cleaned).toEqual(['a-unsent']);
    expect(Object.keys(second.transactions$.peek() ?? {})).toEqual([]);
    expect(server.calls.filter((call) => call.startsWith('insert '))).toEqual([]);
  });

  it('keeps the unsent write and sends it when the same account signs in again, with no clean-up', async () => {
    const { server, reopen } = await leftByAccountA();
    const second = reopen();
    const cleaned = vi.fn();
    const started = second.startSync({ fullReset: true }, { beforeClear: cleaned });
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    await started;

    expect(Object.keys(second.transactions$.peek() ?? {})).toEqual(['a-unsent']);
    expect(server.inserted).toEqual(['transactions a-unsent']);
    expect(cleaned).not.toHaveBeenCalled();
  });
});
