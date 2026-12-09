/** The currency a person in a region most likely spends. */
const REGION_CURRENCY: Record<string, string> = {
  MY: 'MYR', SG: 'SGD', ID: 'IDR', TH: 'THB', PH: 'PHP', VN: 'VND', BN: 'BND', IN: 'INR', PK: 'PKR', BD: 'BDT',
  LK: 'LKR', NP: 'NPR', CN: 'CNY', HK: 'HKD', TW: 'TWD', JP: 'JPY', KR: 'KRW', AU: 'AUD', NZ: 'NZD', US: 'USD',
  CA: 'CAD', MX: 'MXN', BR: 'BRL', AR: 'ARS', CL: 'CLP', CO: 'COP', PE: 'PEN', GB: 'GBP', IE: 'EUR', FR: 'EUR',
  DE: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', BE: 'EUR', PT: 'EUR', AT: 'EUR', FI: 'EUR', GR: 'EUR', CH: 'CHF',
  SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', CZ: 'CZK', HU: 'HUF', RO: 'RON', TR: 'TRY', IL: 'ILS', AE: 'AED',
  SA: 'SAR', QA: 'QAR', KW: 'KWD', OM: 'OMR', BH: 'BHD', EG: 'EGP', MA: 'MAD', NG: 'NGN', ZA: 'ZAR', KE: 'KES',
  GH: 'GHS', UG: 'UGX', TZ: 'TZS',
};

/** Time zones that name a region; a language's region is often a default, as en-US is on phones in Kuala Lumpur. */
const ZONE_REGION: Record<string, string> = {
  'Asia/Kuala_Lumpur': 'MY', 'Asia/Kuching': 'MY', 'Asia/Singapore': 'SG', 'Asia/Jakarta': 'ID', 'Asia/Bangkok': 'TH',
  'Asia/Manila': 'PH', 'Asia/Ho_Chi_Minh': 'VN', 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR', 'Asia/Hong_Kong': 'HK', 'Asia/Shanghai': 'CN', 'Australia/Sydney': 'AU', 'Europe/London': 'GB',
  'Asia/Dubai': 'AE', 'Africa/Lagos': 'NG', 'Africa/Nairobi': 'KE',
};

/**
 * The currency a phone or browser suggests before the user picks one: its time zone's region, else
 * its language's region; null when neither names one Moni knows.
 */
export function suggestedCurrency(locale: string, zone: string): string | null {
  const zoned = ZONE_REGION[zone];
  const region = zoned ?? /[-_]([A-Z]{2})\b/.exec(locale)?.[1];
  return (region && REGION_CURRENCY[region]) || null;
}
