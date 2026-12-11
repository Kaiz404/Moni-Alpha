'use client';

import { useFirstWalletCurrencyKept } from '@/lib/main-currency';

/** Stores the first wallet's currency on load when an earlier write was cut off. */
export function FirstWalletCurrency() {
  useFirstWalletCurrencyKept();
  return null;
}
