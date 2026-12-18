import type { Observable } from '@legendapp/state';
import { fetchProfilePreferences, updateProfilePreferences } from '@repo/data';
import { ensureFinanceTimezone, getProfilePreferences } from '../profile';

jest.mock('@repo/data', () => ({ fetchProfilePreferences: jest.fn(), updateProfilePreferences: jest.fn() }));
jest.mock('@/lib/supabase/client', () => ({ supabase: { name: 'the phone client' } }));
jest.mock('@/lib/store', () => {
  const { observable: make } = jest.requireActual('@legendapp/state');
  const { synced: pulled } = jest.requireActual('@legendapp/state/sync');
  return {
    authReady$: make(true),
    profilePreferences$: make(
      pulled({ get: async () => ({ currency: 'MYR', finance_timezone: 'Asia/Kuala_Lumpur' }) }),
    ),
  };
});

const { authReady$, profilePreferences$ } = jest.requireMock('@/lib/store') as {
  authReady$: Observable<boolean>;
  profilePreferences$: Observable<Record<string, unknown> | undefined>;
};

describe('profile reads', () => {
  beforeEach(() => jest.clearAllMocks());

  it('answers from the store once its pull has landed, without a request of its own', async () => {
    profilePreferences$.get();
    await expect(getProfilePreferences()).resolves.toEqual({ currency: 'MYR', finance_timezone: 'Asia/Kuala_Lumpur' });
    expect(fetchProfilePreferences).not.toHaveBeenCalled();
  });

  it('returns the stored timezone without writing', async () => {
    await expect(ensureFinanceTimezone()).resolves.toBe('Asia/Kuala_Lumpur');
    expect(updateProfilePreferences).not.toHaveBeenCalled();
  });

  it('saves the device timezone into the store when the profile has none', async () => {
    profilePreferences$.set({ currency: 'MYR' });
    const saved = { currency: 'MYR', finance_timezone: 'UTC' };
    jest.mocked(updateProfilePreferences).mockResolvedValueOnce(saved as never);
    jest.spyOn(Intl, 'DateTimeFormat').mockReturnValueOnce({ resolvedOptions: () => ({ timeZone: 'UTC' }) } as never);
    await expect(ensureFinanceTimezone()).resolves.toBe('UTC');
    expect(profilePreferences$.peek()).toEqual(saved);
  });

  it('waits while no account is ready instead of serving what the store holds', async () => {
    authReady$.set(false);
    let answered = false;
    void getProfilePreferences().then(() => {
      answered = true;
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(answered).toBe(false);
    authReady$.set(true);
    await new Promise((r) => setTimeout(r, 20));
    expect(answered).toBe(true);
  });
});
