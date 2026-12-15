import { observe } from '@legendapp/state';
import { SYNCED_TABLES } from '@repo/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { memoryPersist, type MoniPersist } from '../persist';
import { createMoniStore } from '../store';
import { fakeSupabase } from './fake-supabase';

const noAnswer = { message: 'Network request failed', code: undefined, status: 0 };

/** A launch of the app on `persist`, whose transactions pulls get no answer while `lost` says so. */
async function launch(persist: MoniPersist, lost: () => boolean) {
  const { server, supabase } = fakeSupabase();
  for (const table of SYNCED_TABLES) server.tables.set(table, []);
  server.tables.set('wallets', [
    { id: 'w1', user_id: 'user-1', name: 'Cash', currency: 'MYR', deleted: false },
  ]);
  server.fail = (call) => (lost() && call.startsWith('list transactions') ? noAnswer : null);
  const store = createMoniStore({
    supabase,
    persist,
    uuid: () => 'generated-id',
    platform: 'android',
  });
  store.all.forEach((obs$) => observe(() => obs$.get()));
  store.authReady$.set(true);
  void store.enableStoreSync({ fullReset: true });
  await vi.waitFor(() => expect(store.firstPull('wallets')).toBe('landed'));
  return store;
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a transactions pull with no answer', () => {
  it('is lost on a first sign-in, when no pull has reached this device', async () => {
    const store = await launch(memoryPersist(), () => true);
    await vi.waitFor(() => expect(store.firstPull('transactions')).toBe('lost'));
  });

  it('is unanswered on a later launch, over what the earlier pull left', async () => {
    const persist = memoryPersist();
    let offline = false;
    const first = await launch(persist, () => offline);
    await vi.waitFor(() => expect(first.firstPull('transactions')).toBe('landed'));

    offline = true;
    const later = await launch(persist, () => offline);
    await vi.waitFor(() => expect(later.firstPull('transactions')).toBe('unanswered'));
  });
});
