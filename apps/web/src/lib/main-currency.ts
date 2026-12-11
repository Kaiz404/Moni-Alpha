import { observe } from '@legendapp/state';
import { adoptMainCurrency, fetchProfilePreferences } from '@repo/data';
import { userPreferencesSchema } from '@repo/types';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useShellApi } from '@/components/shell/shell-context';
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

/**
 * A page loaded with no currency stored reads the store's once its pull stores one (the store adopts
 * the first wallet's when an earlier write was cut off), so the shell's copy catches up.
 */
export function useFirstWalletCurrencyKept(): void {
  const { currencyStored } = useShellApi().user;
  const router = useRouter();
  useEffect(() => {
    if (currencyStored) return;
    return observe((e) => {
      if (!moniStore().profilePreferences$.get()?.currency) return;
      e.cancel = true;
      router.refresh();
    });
  }, [currencyStored, router]);
}
