'use client';

import { useFirstWalletCurrencyKept } from '@/lib/main-currency';

/** Brings the shell's main currency up to date once the store stores one the page loaded without. */
export function FirstWalletCurrency() {
  useFirstWalletCurrencyKept();
  return null;
}
