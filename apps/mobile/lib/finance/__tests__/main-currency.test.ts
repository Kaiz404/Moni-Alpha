import { adoptMainCurrency, fetchProfilePreferences } from '@repo/data';

import { adoptFirstWalletCurrency, entryWallets, readMainCurrency } from '../main-currency';

const mockPreferences = { value: undefined as unknown, peek: () => mockPreferences.value, set: (next: unknown) => (mockPreferences.value = next) };
const mockWallets = { value: {} as Record<string, unknown> };
jest.mock('@/lib/store', () => ({
  profilePreferences$: { get: () => mockPreferences.peek(), peek: () => mockPreferences.peek(), set: (next: unknown) => mockPreferences.set(next) },
  wallets$: { get: () => mockWallets.value },
}));
jest.mock('@/lib/supabase/client', () => ({ supabase: {} }));
jest.mock('@repo/data', () => ({ adoptMainCurrency: jest.fn(), fetchProfilePreferences: jest.fn() }));

const walletRow = (id: string, currency: string, created_at: string) => ({
  id,
  user_id: 'user-1',
  name: currency,
  type: 'bank',
  currency,
  initial_balance: 100,
  is_active: true,
  display_order: 0,
  deleted: false,
  created_at,
});

describe('readMainCurrency', () => {
  beforeEach(() => {
    mockWallets.value = {
      w2: walletRow('w2', 'USD', '2026-12-02T00:00:00Z'),
      w1: walletRow('w1', 'GBP', '2026-12-01T00:00:00Z'),
    };
  });

  it("uses the profile's currency", () => {
    mockPreferences.value = { currency: 'SGD' };
    expect(readMainCurrency()).toBe('SGD');
  });

  it("counts in the oldest wallet's currency while none is stored, as after the app was killed at the first wallet", () => {
    mockPreferences.value = { theme: 'system' };
    expect(readMainCurrency()).toBe('GBP');
    mockPreferences.value = undefined;
    expect(readMainCurrency()).toBe('GBP');
  });

  it('falls back to MYR with no currency and no wallet', () => {
    mockPreferences.value = {};
    mockWallets.value = {};
    expect(readMainCurrency()).toBe('MYR');
  });
});

describe('entryWallets', () => {
  const yen = { id: 'yen', currency: 'JPY' };
  const cash = { id: 'cash', currency: 'MYR' };
  const wise = { id: 'wise', currency: 'USD' };

  it('keeps to the main currency while a wallet is in it', () => {
    expect(entryWallets([yen, cash, wise], 'MYR')).toEqual([cash]);
  });

  it('offers every wallet when none is in the main currency', () => {
    expect(entryWallets([yen, wise], 'MYR')).toEqual([yen, wise]);
    expect(entryWallets([], 'MYR')).toEqual([]);
  });
});

describe('adoptFirstWalletCurrency', () => {
  beforeEach(() => {
    mockPreferences.value = { currency: 'MYR', theme: 'system', notifications_enabled: true };
  });

  it("shows the first wallet's currency and keeps what the server stored", async () => {
    jest.mocked(adoptMainCurrency).mockResolvedValue({ currency: 'JPY', theme: 'system', notifications_enabled: true });
    await adoptFirstWalletCurrency('jpy');
    expect(mockPreferences.value).toEqual({ currency: 'JPY', theme: 'system', notifications_enabled: true });
  });

  it('takes the stored currency back when the account already had one', async () => {
    jest.mocked(adoptMainCurrency).mockResolvedValue(null);
    jest.mocked(fetchProfilePreferences).mockResolvedValue({ currency: 'MYR', theme: 'system', notifications_enabled: true });
    await adoptFirstWalletCurrency('JPY');
    expect(mockPreferences.value).toEqual({ currency: 'MYR', theme: 'system', notifications_enabled: true });
  });

  it('puts the old preferences back when the write fails', async () => {
    jest.mocked(adoptMainCurrency).mockRejectedValue(new Error('offline'));
    await adoptFirstWalletCurrency('JPY');
    expect(mockPreferences.value).toEqual({ currency: 'MYR', theme: 'system', notifications_enabled: true });
  });
});
