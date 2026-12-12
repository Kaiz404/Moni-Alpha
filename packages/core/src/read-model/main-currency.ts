import type { CurrencyCode } from '@repo/types';

import type { FinanceWallet } from './types';

/** What an account with no main currency stored counts in until its first wallet sets one. */
export const FALLBACK_MAIN_CURRENCY = 'MYR' as CurrencyCode;

function oldestFirst(a: FinanceWallet, b: FinanceWallet): number {
  if (a.createdAt !== b.createdAt) return !a.createdAt ? 1 : !b.createdAt ? -1 : a.createdAt.localeCompare(b.createdAt);
  return a.displayOrder - b.displayOrder;
}

/** The currency an account's first wallet set: its oldest active wallet's. */
export function firstWalletCurrency(wallets: readonly FinanceWallet[]): CurrencyCode | null {
  return [...wallets].filter((wallet) => wallet.isActive).sort(oldestFirst)[0]?.currency ?? null;
}

/**
 * The main currency totals count in. With none stored, the first wallet's: setting it is a write a
 * reload or a killed app can cut off while the wallet itself still lands.
 */
export function mainCurrencyOf(stored: string | null | undefined, wallets: readonly FinanceWallet[]): CurrencyCode {
  return ((stored || null)?.toUpperCase() ?? firstWalletCurrency(wallets) ?? FALLBACK_MAIN_CURRENCY) as CurrencyCode;
}

/**
 * What a wallet picker offers: every wallet, those in the main currency first, as an entry takes its
 * wallet's currency. `lockedTo` keeps one currency, for a transfer's other end or a split bill.
 */
export function walletChoices<W extends { id: string; currency: string }>(
  wallets: readonly W[],
  mainCurrency: string,
  { lockedTo, exclude }: { lockedTo?: string | null; exclude?: string | null } = {},
): W[] {
  const offered = wallets.filter((wallet) => (!lockedTo || wallet.currency === lockedTo) && wallet.id !== exclude);
  return [...offered.filter((wallet) => wallet.currency === mainCurrency), ...offered.filter((wallet) => wallet.currency !== mainCurrency)];
}
