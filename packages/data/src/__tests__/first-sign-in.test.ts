import { observe } from '@legendapp/state';
import { SYNCED_TABLES } from '@repo/core';
import { describe, expect, it, vi } from 'vitest';

import { memoryPersist } from '../persist';
import { createMoniStore } from '../store';
import { fakeSupabase } from './fake-supabase';

describe('a first sign-in', () => {
  it('asks once for each table and the profile, though the screens watched them before sign-in', async () => {
    const { server, supabase } = fakeSupabase();
    server.latency = () => 50;
    for (const table of SYNCED_TABLES) server.tables.set(table, []);
    server.tables.set('wallets', [{ id: 'w1', user_id: 'user-1', name: 'Cash', currency: 'MYR', deleted: false }]);
    const store = createMoniStore({ supabase, persist: memoryPersist(), uuid: () => 'generated-id', platform: 'android' });
    store.all.forEach((obs$) => observe(() => obs$.get()));

    await store.startSync({ fullReset: true });
    await vi.waitFor(() => expect(store.firstPull('splits')).toBe('landed'));

    expect(server.calls.filter((call) => call.startsWith('list ')).sort()).toEqual(
      [...SYNCED_TABLES.map((table) => `list ${table} 0-999`), 'list profiles'].sort(),
    );
  });
});
