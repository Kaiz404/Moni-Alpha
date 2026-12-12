import { currencySymbol, suggestedCurrency } from '@repo/core';
import { decimalToMinor, type MinorAmount } from '@repo/types';

type CurrencyChoice = { code: string; name: string; symbol: string };

/** Every current currency the browser can name, by name. Old and fund codes the browser can't name drop out. */
export function currencyChoices(codes: readonly string[], locale = 'en'): CurrencyChoice[] {
  const names = new Intl.DisplayNames([locale], { type: 'currency', fallback: 'none' });
  return codes
    .flatMap((code) => {
      const name = names.of(code);
      return name && !/\(\d{4}/.test(name) && !/^X/.test(code) ? [{ code, name: sentenceCase(name), symbol: currencySymbol(code) }] : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Where a first wallet's currency starts: the browser's time zone or language region, else US dollars. */
export function firstWalletCurrency(locale: string, zone: string): string {
  return suggestedCurrency(locale, zone) ?? 'USD';
}

/** "Malaysian Ringgit" as the glossary writes it: "Malaysian ringgit", the unit in lower case. */
function sentenceCase(name: string): string {
  return name.replace(/ ([A-Z])([a-z]+)$/, (_, first: string, rest: string) => ` ${first.toLowerCase()}${rest}`);
}

/** The starting balance as typed: "2,281.80", "RM 86.40" or "12." (12.00); empty is zero; anything else, or too large to store, is null. */
export function parseBalance(text: string): MinorAmount | null {
  const plain = text.replace(/[^\d.,-]/g, '').replace(/,/g, '').replace(/\.$/, '');
  if (!plain) return 0 as MinorAmount;
  if (!/^-?\d+(\.\d{1,2})?$/.test(plain)) return null;
  try {
    return decimalToMinor(plain);
  } catch {
    return null;
  }
}
