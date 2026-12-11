import { useValue } from '@legendapp/state/react';
import { mainCurrencyOf, suggestedCurrency, toFinanceWallet, type FinanceWallet } from '@repo/core';
import { adoptMainCurrency, fetchProfilePreferences } from '@repo/data';
import { userPreferencesSchema, type CurrencyCode } from '@repo/types';
import { profilePreferences$, wallets$ } from '@/lib/store';
import { getRecordValues } from '@/lib/store/helpers';
import { supabase } from '@/lib/supabase/client';

/**
 * The main currency now, reactive in a selector. With none stored, the first wallet's, which the next
 * pull stores; wallets are read only then.
 */
export function readMainCurrency(): CurrencyCode {
  const stored = profilePreferences$.get()?.currency;
  if (stored) return mainCurrencyOf(stored, []);
  const wallets = getRecordValues(wallets$).map(toFinanceWallet).filter((wallet): wallet is FinanceWallet => wallet !== null);
  return mainCurrencyOf(undefined, wallets);
}

export function useMainCurrency(): CurrencyCode {
  return useValue(readMainCurrency);
}

/** Whether the user has a wallet yet; the first one sets the main currency. */
export function useHasWallet(): boolean {
  return useValue(() => getRecordValues<{ deleted?: boolean }>(wallets$).some((wallet) => !wallet.deleted));
}

/** Where a first wallet's currency starts: the phone's time zone or language region, else US dollars. */
export function deviceCurrency(): CurrencyCode {
  const { locale, timeZone } = Intl.DateTimeFormat().resolvedOptions();
  return (suggestedCurrency(locale, timeZone ?? '') ?? 'USD') as CurrencyCode;
}

/**
 * A first wallet sets the main currency when none is stored, as the web's wallet step does. Home
 * shows it at once; the server keeps a currency already stored, and a failed write puts the old one
 * back.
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
