import { CURRENCIES, suggestedCurrency, typedDecimal, type Currency } from '@repo/core';
import { decimalToMinor, type MinorAmount } from '@repo/types';

/** Every currency a wallet can hold, by name, from the table the phone shares. */
export function currencyChoices(): Currency[] {
  return [...CURRENCIES].sort((a, b) => a.name.localeCompare(b.name));
}

/** Where a first wallet's currency starts: the browser's time zone or language region, else US dollars. */
export function firstWalletCurrency(locale: string, zone: string): string {
  return suggestedCurrency(locale, zone) ?? 'USD';
}

/** The starting balance as typed: "2,281.80" or "RM 86.40"; empty is zero; anything else is null. */
export function parseBalance(text: string): MinorAmount | null {
  const plain = typedDecimal(text);
  if (!plain) return 0 as MinorAmount;
  if (!/^-?\d+(\.\d{0,2})?$/.test(plain)) return null;
  return decimalToMinor(plain);
}
