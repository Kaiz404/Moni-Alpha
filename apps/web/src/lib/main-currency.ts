import { observe, syncState } from '@legendapp/state';
import { toFinanceWallet, type FinanceWallet } from '@repo/core';
import { adoptMainCurrency, fetchProfilePreferences } from '@repo/data';
import { userPreferencesSchema, type CurrencyCode } from '@repo/types';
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

function oldestFirst(a: FinanceWallet, b: FinanceWallet): number {
  if (a.createdAt !== b.createdAt) return !a.createdAt ? 1 : !b.createdAt ? -1 : a.createdAt.localeCompare(b.createdAt);
  return a.displayOrder - b.displayOrder;
}

/** The main currency an account with no stored one has: its oldest wallet's, the one that set it. */
export function firstWalletCurrency(wallets: readonly FinanceWallet[]): CurrencyCode | null {
  return [...wallets].filter((wallet) => wallet.isActive).sort(oldestFirst)[0]?.currency ?? null;
}

/** The store's first wallet currency once the wallets have pulled, null when there are none, undefined before. */
function storedFirstWalletCurrency(): CurrencyCode | null | undefined {
  const store = moniStore();
  if (!syncState(store.wallets$).isLoaded.get()) return undefined;
  const rows = Object.values((store.wallets$.get() as Record<string, Record<string, unknown>> | undefined) ?? {});
  return firstWalletCurrency(rows.map(toFinanceWallet).filter((wallet): wallet is FinanceWallet => wallet !== null));
}

/**
 * New wallet's save adopts the currency, but a reload or a closed tab can cut that write off while the
 * wallet itself, queued in the store, still lands. So when a page loads for an account with wallets and
 * no stored currency, the oldest wallet's currency is adopted then. Until it is stored, `useLedger`
 * reads the same wallet's currency, so Home never shows the fallback first.
 */
export function useFirstWalletCurrencyKept(): void {
  const { currencyStored } = useShellApi().user;
  const router = useRouter();
  useEffect(() => {
    if (currencyStored) return;
    return observe((e) => {
      const first = storedFirstWalletCurrency();
      if (first === undefined) return;
      e.cancel = true;
      if (first) void adoptFirstWalletCurrency(first).then(() => router.refresh());
    });
  }, [currencyStored, router]);
}
