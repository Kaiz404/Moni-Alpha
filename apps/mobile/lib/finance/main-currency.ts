import { useValue } from '@legendapp/state/react';
import { adoptMainCurrency, fetchProfilePreferences } from '@repo/data';
import { userPreferencesSchema, type CurrencyCode, type UserPreferences } from '@repo/types';
import { profilePreferences$ } from '@/lib/store';
import { supabase } from '@/lib/supabase/client';

const DEFAULT_MAIN_CURRENCY = 'MYR' as CurrencyCode;

export function selectMainCurrency(
  preferences: Partial<UserPreferences> | null | undefined,
): CurrencyCode {
  return (preferences?.currency || DEFAULT_MAIN_CURRENCY).toUpperCase() as CurrencyCode;
}

export function useMainCurrency(): CurrencyCode {
  return useValue(() => selectMainCurrency(profilePreferences$.get()));
}

/**
 * The guide's first wallet sets the main currency when none is stored, as the web's wallet step
 * does. Home shows it at once; the server keeps a currency already stored, and a failed write puts
 * the old one back.
 */
export async function adoptFirstWalletCurrency(currency: string): Promise<void> {
  const previous = profilePreferences$.peek();
  profilePreferences$.set({ ...userPreferencesSchema.parse(previous ?? {}), currency: currency.toUpperCase() });
  try {
    profilePreferences$.set((await adoptMainCurrency(supabase, currency)) ?? (await fetchProfilePreferences(supabase)));
  } catch {
    profilePreferences$.set(previous);
  }
}

/**
 * The wallets a new entry can come from: those in the main currency, or every wallet when none is
 * in it, so an account whose wallets are all in another currency can still add. The entry then
 * takes its wallet's currency.
 */
export function entryWallets<W extends { currency: string }>(wallets: readonly W[], mainCurrency: string): W[] {
  const inMain = wallets.filter((wallet) => wallet.currency === mainCurrency);
  return inMain.length > 0 ? inMain : [...wallets];
}
