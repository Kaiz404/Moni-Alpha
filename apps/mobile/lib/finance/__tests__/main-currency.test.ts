import { adoptMainCurrency, fetchProfilePreferences } from '@repo/data';

import { adoptFirstWalletCurrency, entryWallets, selectMainCurrency } from '../main-currency';

const mockPreferences = { value: undefined as unknown, peek: () => mockPreferences.value, set: (next: unknown) => (mockPreferences.value = next) };
jest.mock('@/lib/store', () => ({ profilePreferences$: { peek: () => mockPreferences.peek(), set: (next: unknown) => mockPreferences.set(next) } }));
jest.mock('@/lib/supabase/client', () => ({ supabase: {} }));
jest.mock('@repo/data', () => ({ adoptMainCurrency: jest.fn(), fetchProfilePreferences: jest.fn() }));

describe('selectMainCurrency', () => {
  it('falls back to MYR when the profile has no currency', () => {
    expect(selectMainCurrency({})).toBe('MYR');
    expect(selectMainCurrency(undefined)).toBe('MYR');
  });

  it("uses the profile's currency", () => {
    expect(selectMainCurrency({ currency: 'SGD' })).toBe('SGD');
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
