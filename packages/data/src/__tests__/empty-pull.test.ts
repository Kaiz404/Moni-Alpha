import { observe } from '@legendapp/state';
import { SYNCED_TABLES } from '@repo/core';
import { afterEach, expect, it, vi } from 'vitest';

import { memoryPersist } from '../persist';
import { createMoniStore } from '../store';
import { fakeSupabase } from './fake-supabase';

afterEach(() => {
  vi.useRealTimers();
});

it('pulls a row stamped after an empty pull, on a phone whose clock runs an hour fast', async () => {
  const { server, supabase } = fakeSupabase();
  const store = createMoniStore({ supabase, persist: memoryPersist(), uuid: () => 'generated-id', platform: 'android' });
  for (const table of SYNCED_TABLES) server.tables.set(table, []);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-14T13:00:00.000Z'));
  store.all.forEach((obs$) => observe(() => obs$.get()));
  store.authReady$.set(true);
  await store.enableStoreSync();

  server.tables.get('transactions')!.push({
    id: 'from-the-web',
    user_id: 'user-1',
    wallet_id: 'w1',
    amount: 12,
    currency: 'MYR',
    type: 'expense',
    deleted: false,
    created_at: '2026-10-14T12:05:00.000Z',
    updated_at: '2026-10-14T12:05:00.000Z',
  });
  await store.enableStoreSync();

  expect(Object.keys(store.transactions$.peek() ?? {})).toEqual(['from-the-web']);
});
