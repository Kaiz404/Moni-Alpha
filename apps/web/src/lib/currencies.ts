import { currencySymbol } from '@repo/core';
import { decimalToMinor, type MinorAmount } from '@repo/types';

export type CurrencyChoice = { code: string; name: string; symbol: string };

/** Where a browser's region points when it names one: the currency a person there most likely spends. */
const REGION_CURRENCY: Record<string, string> = {
  MY: 'MYR', SG: 'SGD', ID: 'IDR', TH: 'THB', PH: 'PHP', VN: 'VND', BN: 'BND', IN: 'INR', PK: 'PKR', BD: 'BDT',
  LK: 'LKR', NP: 'NPR', CN: 'CNY', HK: 'HKD', TW: 'TWD', JP: 'JPY', KR: 'KRW', AU: 'AUD', NZ: 'NZD', US: 'USD',
  CA: 'CAD', MX: 'MXN', BR: 'BRL', AR: 'ARS', CL: 'CLP', CO: 'COP', PE: 'PEN', GB: 'GBP', IE: 'EUR', FR: 'EUR',
  DE: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', BE: 'EUR', PT: 'EUR', AT: 'EUR', FI: 'EUR', GR: 'EUR', CH: 'CHF',
  SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', CZ: 'CZK', HU: 'HUF', RO: 'RON', TR: 'TRY', IL: 'ILS', AE: 'AED',
  SA: 'SAR', QA: 'QAR', KW: 'KWD', OM: 'OMR', BH: 'BHD', EG: 'EGP', MA: 'MAD', NG: 'NGN', ZA: 'ZAR', KE: 'KES',
  GH: 'GHS', UG: 'UGX', TZ: 'TZS',
};

/** Time zones that name a region when the browser's language doesn't, as en-US does in Kuala Lumpur. */
const ZONE_REGION: Record<string, string> = {
  'Asia/Kuala_Lumpur': 'MY', 'Asia/Kuching': 'MY', 'Asia/Singapore': 'SG', 'Asia/Jakarta': 'ID', 'Asia/Bangkok': 'TH',
  'Asia/Manila': 'PH', 'Asia/Ho_Chi_Minh': 'VN', 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR', 'Asia/Hong_Kong': 'HK', 'Asia/Shanghai': 'CN', 'Australia/Sydney': 'AU', 'Europe/London': 'GB',
  'Asia/Dubai': 'AE', 'Africa/Lagos': 'NG', 'Africa/Nairobi': 'KE',
};

/** The currency the browser suggests, from its language's region or else its time zone; null when neither says. */
export function suggestedCurrency(locale: string, zone: string): string | null {
  const region = /[-_]([A-Z]{2})\b/.exec(locale)?.[1] ?? ZONE_REGION[zone];
  return (region && REGION_CURRENCY[region]) || null;
}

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

/** "Malaysian Ringgit" as the glossary writes it: "Malaysian ringgit", the unit in lower case. */
function sentenceCase(name: string): string {
  return name.replace(/ ([A-Z])([a-z]+)$/, (_, first: string, rest: string) => ` ${first.toLowerCase()}${rest}`);
}

/** The starting balance as typed: "2,281.80" or "RM 86.40"; empty is zero; anything else is null. */
export function parseBalance(text: string): MinorAmount | null {
  const plain = text.replace(/[^\d.,-]/g, '').replace(/,/g, '');
  if (!plain) return 0 as MinorAmount;
  if (!/^-?\d+(\.\d{0,2})?$/.test(plain)) return null;
  return decimalToMinor(plain);
}
