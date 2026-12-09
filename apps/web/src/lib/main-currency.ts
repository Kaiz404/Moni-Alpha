import { adoptMainCurrency, fetchProfilePreferences } from '@repo/data';
import { userPreferencesSchema } from '@repo/types';
import { moniStore } from '@/lib/moni-store';

/**
 * A first wallet sets the main currency when none is stored, as on the phone. Home shows it at once;
 * the server keeps a currency already stored, and a failed write puts the old one back.
 */
export async function adoptFirstWalletCurrency(currency: string): Promise<void> {
  const store = moniStore();
  const previous = store.profilePreferences$.peek();
  store.profilePreferences$.set({ ...userPreferencesSchema.parse(previous ?? {}), currency: currency.toUpperCase() });
  try {
    store.profilePreferences$.set((await adoptMainCurrency(store.supabase, currency)) ?? (await fetchProfilePreferences(store.supabase)));
  } catch {
    store.profilePreferences$.set(previous);
  }
}
