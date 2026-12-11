import { observe } from '@legendapp/state';
import { describe, expect, it } from 'vitest';

import { memoryPersist } from '../persist';
import { createMoniStore } from '../store';
import { fakeSupabase } from './fake-supabase';

const wallet = (id: string, currency: string, createdAt: string) => ({
  id,
  user_id: 'user-1',
  name: currency,
  type: 'bank',
  currency,
  initial_balance: 100,
  color: '#7CD76C',
  icon: 'bank',
  is_active: true,
  display_order: 0,
  deleted: false,
  created_at: createdAt,
  updated_at: createdAt,
});

/** The next launch after an app or a tab closed with its first wallet saved. */
async function launch(preferences: Record<string, unknown>) {
  const { server, supabase } = fakeSupabase();
  server.tables.set('profiles', [{ id: 'user-1', preferences }]);
  server.tables.set('wallets', [wallet('w2', 'USD', '2026-12-02T00:00:00Z'), wallet('w1', 'GBP', '2026-12-01T00:00:00Z')]);
  const store = createMoniStore({ supabase, persist: memoryPersist(), uuid: () => crypto.randomUUID(), platform: 'android' });
  store.all.forEach((obs$) => observe(() => obs$.get()));
  store.authReady$.set(true);
  await store.enableStoreSync({ fullReset: true });
  const stored = () => (server.tables.get('profiles')?.[0]?.preferences as Record<string, unknown>).currency;
  return { store, stored };
}

describe('a first wallet whose currency write was cut off', () => {
  it('sets the main currency to the oldest wallet’s on the next pull', async () => {
    const { store, stored } = await launch({ theme: 'system', notifications_enabled: true });

    expect(stored()).toBe('GBP');
    expect(store.profilePreferences$.peek()?.currency).toBe('GBP');
  });

  it('leaves a stored currency as it is', async () => {
    const { store, stored } = await launch({ currency: 'SGD' });

    expect(stored()).toBe('SGD');
    expect(store.profilePreferences$.peek()?.currency).toBe('SGD');
  });
});
