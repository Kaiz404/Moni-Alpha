import { CURRENCIES, suggestedCurrency, type Currency } from '@repo/core';

/** Every currency a wallet can hold, by name, from the table the phone shares. */
export function currencyChoices(): Currency[] {
  return [...CURRENCIES].sort((a, b) => a.name.localeCompare(b.name));
}

/** Where a first wallet's currency starts: the browser's time zone or language region, else US dollars. */
export function firstWalletCurrency(locale: string, zone: string): string {
  return suggestedCurrency(locale, zone) ?? 'USD';
}
