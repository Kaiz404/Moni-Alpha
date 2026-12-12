import { CURRENCIES, parseBalanceInput, suggestedCurrency, typedDecimal, type Currency } from '@repo/core';
import { decimalToMinor, type MinorAmount } from '@repo/types';

/** Every currency a wallet can hold, by name, from the table the phone shares. */
export function currencyChoices(): Currency[] {
  return [...CURRENCIES].sort((a, b) => a.name.localeCompare(b.name));
}

/** Where a first wallet's currency starts: the browser's time zone or language region, else US dollars. */
export function firstWalletCurrency(locale: string, zone: string): string {
  return suggestedCurrency(locale, zone) ?? 'USD';
}

/**
 * The starting balance as typed: "2,281.80", "RM 86.40", "99,5" or "12." (12.00); empty is zero;
 * more decimals than the currency has ("12.50" in yen), anything else, or too large to store, is null.
 */
export function parseBalance(text: string, currency: string): MinorAmount | null {
  if (!typedDecimal(text)) return 0 as MinorAmount;
  const value = parseBalanceInput(text, currency);
  return value === null ? null : decimalToMinor(value);
}
