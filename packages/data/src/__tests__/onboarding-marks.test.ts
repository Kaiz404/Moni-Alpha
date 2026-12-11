import { observe, type Change } from '@legendapp/state';
import type { PersistMetadata, PersistOptions } from '@legendapp/state/sync';
import { describe, expect, it } from 'vitest';

import { memoryPersist, type MoniPersist } from '../persist';
import { createMoniStore } from '../store';
import { fakeSupabase } from './fake-supabase';

const HOUR_MS = 60 * 60 * 1000;

const wallet = (id: string, over: { name?: string; type?: 'cash'; created_at?: string; updated_at?: string } = {}) => ({
  id,
  user_id: 'user-1',
  name: 'Maybank',
  type: 'bank' as 'bank' | 'cash',
  currency: 'MYR',
  initial_balance: 0,
  color: '#7CD76C',
  icon: 'bank',
  is_active: true,
  display_order: 0,
  deleted: false,
  ...over,
});

async function settle() {
  for (let i = 0; i < 5; i += 1) await new Promise((resolve) => setTimeout(resolve, 20));
}

function launch({ accountAgeMs = HOUR_MS, offline = false } = {}) {
  const { server, supabase } = fakeSupabase();
  server.userCreatedAt = new Date(Date.now() - accountAgeMs).toISOString();
  server.offline = offline;
  for (const table of ['wallets', 'transactions']) server.tables.set(table, []);
  const store = createMoniStore({ supabase, persist: memoryPersist(), uuid: () => crypto.randomUUID(), platform: 'web' });
  store.all.forEach((obs$) => observe(() => obs$.get()));
  store.authReady$.set(true);
  store.watchSession();
  const marks = () => server.calls.filter((call) => call.startsWith('rpc ')).map((call) => call.split(' ')[2]);
  return { server, store, marks };
}

/**
 * A device's storage that stops taking writes once the app is killed. `disk` is what the next launch
 * reads.
 */
function killablePersist() {
  const live = memoryPersist();
  const disk = memoryPersist();
  let killed = false;
  const plugin = Object.create(live.plugin) as MoniPersist['plugin'];
  plugin.set = (table: string, changes: Change[], config: PersistOptions) => {
    if (!killed) disk.plugin.set(table, structuredClone(changes), config);
    return live.plugin.set(table, changes, config);
  };
  plugin.setMetadata = (table: string, metadata: PersistMetadata, config: PersistOptions) => {
    if (!killed) disk.plugin.setMetadata(table, structuredClone(metadata), config);
    return live.plugin.setMetadata(table, metadata, config);
  };
  return {
    persist: { plugin, flags: disk.flags } satisfies MoniPersist,
    disk,
    kill: () => {
      killed = true;
    },
  };
}

describe('the onboarding steps the store marks', () => {
  it('marks signed_up, then the first wallet and entry that reach the server, each once', async () => {
    const { store, marks } = launch();
    await store.enableStoreSync({ fullReset: true });
    store.wallets$['w1']!.set(wallet('w1'));
    store.wallets$['w2']!.set(wallet('w2', { name: 'Cash', type: 'cash' }));
    await settle();
    store.transactions$['t1']!.set({
      id: 't1',
      user_id: 'user-1',
      wallet_id: 'w1',
      amount: 12,
      currency: 'MYR',
      type: 'expense',
      deleted: false,
    });
    await settle();

    expect(marks()).toEqual(['signed_up', 'wallet_made', 'first_entry']);
  });

  it('marks the steps whose rows reached the server before a reload cut their marks off', async () => {
    const { server, store, marks } = launch();
    server.tables.set('wallets', [{ ...wallet('w1'), created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z' }]);
    await store.enableStoreSync({ fullReset: true });
    await settle();
    await store.enableStoreSync({ fullReset: true });
    await settle();

    expect(marks()).toEqual(['signed_up', 'wallet_made']);
  });

  it('marks the first wallet after the app was killed between its insert landing and the answer', async () => {
    const { server, supabase } = fakeSupabase();
    server.userCreatedAt = new Date(Date.now() - HOUR_MS).toISOString();
    let tick = 0;
    server.clock = () => new Date(Date.now() + (tick += 1)).toISOString();
    for (const table of ['wallets', 'transactions']) server.tables.set(table, []);
    server.tables.set('profiles', [{ id: 'user-1', preferences: {} }]);
    const device = killablePersist();
    const first = createMoniStore({ supabase, persist: device.persist, uuid: () => crypto.randomUUID(), platform: 'android' });
    first.all.forEach((obs$) => observe(() => obs$.get()));
    first.authReady$.set(true);
    await first.enableStoreSync({ fullReset: true });
    await settle();
    server.realtime.set('wallets', [...(server.realtime.get('wallets') ?? []), device.kill]);
    first.wallets$['w1']!.set(wallet('w1'));
    await settle();
    const stored = device.disk.plugin.getTable<Record<string, { created_at?: string }>>('wallets', {}, {});
    expect(stored['w1']).toBeDefined();
    expect(stored['w1']!.created_at).toBeUndefined();

    const sentBefore = server.calls.length;
    server.latency = (call) => (call.startsWith('list ') ? 50 : 0);
    const relaunched = createMoniStore({ supabase, persist: device.disk, uuid: () => crypto.randomUUID(), platform: 'android' });
    relaunched.all.forEach((obs$) => observe(() => obs$.get()));
    relaunched.authReady$.set(true);
    await relaunched.enableStoreSync({ fullReset: true });
    await new Promise((resolve) => setTimeout(resolve, 300));

    const marksAfterRelaunch = server.calls.slice(sentBefore).filter((call) => call.startsWith('rpc ')).map((call) => call.split(' ')[2]);
    expect(marksAfterRelaunch).toEqual(['signed_up', 'wallet_made']);
  });

  it('marks nothing for rows pulled into an account older than a day', async () => {
    const { server, store, marks } = launch({ accountAgeMs: 2 * 24 * HOUR_MS });
    server.tables.set('wallets', [{ ...wallet('w1'), created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z' }]);
    await store.enableStoreSync({ fullReset: true });
    await settle();

    expect(marks()).toEqual([]);
  });

  it('sends a step again after a request that failed, and only then', async () => {
    const { server, store, marks } = launch({ offline: true });
    await settle();
    server.offline = false;
    store.watchSession();
    await settle();
    store.watchSession();
    await settle();

    expect(marks()).toEqual(['signed_up', 'signed_up']);
  });

  it('never marks signed_up for an account older than a day', async () => {
    const { marks } = launch({ accountAgeMs: 2 * 24 * HOUR_MS });
    await settle();

    expect(marks()).toEqual([]);
  });

  it('marks again for the next account after sign-out', async () => {
    const { store, marks } = launch();
    await settle();
    await store.signOutEverywhere();
    store.watchSession();
    await settle();

    expect(marks()).toEqual(['signed_up', 'signed_up']);
  });
});
