import { beforeEach, describe, expect, it } from 'vitest';

import { adoptMainCurrency, moveDefaultWallet, saveViewPref, updateProfilePreferences } from '../profile';
import { fakeSupabase } from './fake-supabase';

const { server, supabase } = fakeSupabase();

beforeEach(() => {
  server.tables.clear();
  server.offline = false;
  server.userId = 'user-1';
});

describe('updateProfilePreferences', () => {
  it('merges the patch into what is stored and keeps the rest', async () => {
    server.tables.set('profiles', [
      { id: 'user-1', preferences: { currency: 'SGD', theme: 'dark', monthly_budget: 2000 } },
      { id: 'user-2', preferences: { currency: 'USD' } },
    ]);
    const kept = await updateProfilePreferences(supabase, { moni_tone: 'playful', theme: 'light' });

    expect(kept).toEqual({
      currency: 'SGD',
      theme: 'light',
      notifications_enabled: true,
      monthly_budget: 2000,
      moni_tone: 'playful',
    });
    expect(server.tables.get('profiles')).toEqual([
      {
        id: 'user-1',
        preferences: {
          currency: 'SGD',
          theme: 'light',
          monthly_budget: 2000,
          moni_tone: 'playful',
        },
      },
      { id: 'user-2', preferences: { currency: 'USD' } },
    ]);
  });

  it('picks no main currency for a newcomer when another setting is saved', async () => {
    server.tables.set('profiles', [{ id: 'user-1', preferences: { theme: 'system', notifications_enabled: true } }]);
    const kept = await updateProfilePreferences(supabase, { habit_days: ['2026-12-09'] });

    expect(kept.currency).toBeUndefined();
    expect(server.tables.get('profiles')).toEqual([
      { id: 'user-1', preferences: { theme: 'system', notifications_enabled: true, habit_days: ['2026-12-09'] } },
    ]);
  });

  it('writes nothing while signed out', async () => {
    server.tables.set('profiles', [{ id: 'user-1', preferences: { currency: 'SGD' } }]);
    server.userId = null;
    await expect(updateProfilePreferences(supabase, { theme: 'dark' })).rejects.toThrow(
      'User ID required',
    );
    expect(server.tables.get('profiles')).toEqual([{ id: 'user-1', preferences: { currency: 'SGD' } }]);
  });
});

describe('saveViewPref', () => {
  it("stores one pick beside the account's other picks and settings", async () => {
    server.tables.set('profiles', [
      { id: 'user-1', preferences: { currency: 'SGD', view_prefs: { home_categories: '90d', from_a_newer_build: 'x' } } },
    ]);
    await saveViewPref(supabase, 'home_ring', 'month');

    expect(server.tables.get('profiles')).toEqual([
      {
        id: 'user-1',
        preferences: { currency: 'SGD', view_prefs: { home_categories: '90d', from_a_newer_build: 'x', home_ring: 'month' } },
      },
    ]);
  });

  it('starts the picks on an account that has none', async () => {
    server.tables.set('profiles', [{ id: 'user-1', preferences: { theme: 'dark' } }]);
    await saveViewPref(supabase, 'activity_sort', { key: 'amount', dir: 'asc' });

    expect(server.tables.get('profiles')).toEqual([
      { id: 'user-1', preferences: { theme: 'dark', view_prefs: { activity_sort: { key: 'amount', dir: 'asc' } } } },
    ]);
  });
});

describe('adoptMainCurrency', () => {
  it("makes a newcomer's first wallet currency the main one", async () => {
    server.tables.set('profiles', [{ id: 'user-1', preferences: { theme: 'system' } }]);

    const kept = await adoptMainCurrency(supabase, 'jpy');

    expect(kept).toEqual({ currency: 'JPY', theme: 'system', notifications_enabled: true });
    expect(server.tables.get('profiles')).toEqual([{ id: 'user-1', preferences: { theme: 'system', currency: 'JPY' } }]);
  });

  it('leaves a main currency already stored, MYR included', async () => {
    server.tables.set('profiles', [{ id: 'user-1', preferences: { currency: 'MYR' } }]);

    expect(await adoptMainCurrency(supabase, 'JPY')).toBeNull();
    expect(server.tables.get('profiles')).toEqual([{ id: 'user-1', preferences: { currency: 'MYR' } }]);
  });
});

describe('moveDefaultWallet', () => {
  it('clears the default when its wallet is deleted, and Undo puts it back', async () => {
    server.tables.set('profiles', [{ id: 'user-1', preferences: { currency: 'SGD', default_wallet_id: 'a1b2c3d4-0000-4000-8000-000000000001' } }]);

    const cleared = await moveDefaultWallet(supabase, 'a1b2c3d4-0000-4000-8000-000000000001', null);
    expect(cleared).toEqual({ currency: 'SGD', theme: 'system', notifications_enabled: true, default_wallet_id: null });

    const restored = await moveDefaultWallet(supabase, null, 'a1b2c3d4-0000-4000-8000-000000000001');
    expect(restored).toEqual({ currency: 'SGD', theme: 'system', notifications_enabled: true, default_wallet_id: 'a1b2c3d4-0000-4000-8000-000000000001' });
    expect(server.tables.get('profiles')).toEqual([
      { id: 'user-1', preferences: { currency: 'SGD', default_wallet_id: 'a1b2c3d4-0000-4000-8000-000000000001' } },
    ]);
  });

  it('leaves a different default alone', async () => {
    server.tables.set('profiles', [{ id: 'user-1', preferences: { currency: 'SGD', default_wallet_id: 'a1b2c3d4-0000-4000-8000-000000000002' } }]);

    expect(await moveDefaultWallet(supabase, 'a1b2c3d4-0000-4000-8000-000000000001', null)).toBeNull();
    expect(await moveDefaultWallet(supabase, null, 'a1b2c3d4-0000-4000-8000-000000000001')).toBeNull();
    expect(server.tables.get('profiles')).toEqual([
      { id: 'user-1', preferences: { currency: 'SGD', default_wallet_id: 'a1b2c3d4-0000-4000-8000-000000000002' } },
    ]);
  });
});

