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

/** The starting balance as typed: "2,281.80", "RM 86.40", "99,5" or "12." (12.00); empty is zero; anything else, or too large to store, is null. */
export function parseBalance(text: string): MinorAmount | null {
  const plain = typedDecimal(text);
  if (!plain) return 0 as MinorAmount;
  if (!/^-?\d+(\.\d{1,2})?$/.test(plain)) return null;
  try {
    return decimalToMinor(plain);
  } catch {
    return null;
  }
}
