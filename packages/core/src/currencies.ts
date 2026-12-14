/**
 * Every active ISO 4217 currency a wallet can hold: its code, its name, its plural inside a
 * sentence ("Bank, lira"), and the symbol money prints with. A fixed table, not the runtime: Hermes
 * names few currencies and gives most symbols as the bare code, while Node and browsers give "₺", so
 * the phone and the web would print one wallet two ways. Where no symbol is the currency's own (a
 * bare "$", "kr" shared by three krone, a single letter), the code stands in. Generated from Node's
 * ICU, then the plurals the app says shortly ("ringgit", "dollars") set by hand; the ten most used
 * lead, then the rest by name.
 */
export type Currency = { code: string; name: string; plural: string; symbol: string; decimals: 0 | 2 };

/**
 * The currencies written and typed with no decimals: ISO 4217's minor unit is 0, and Node's ICU
 * formats them with none too. Fixed here, since Hermes and browsers disagree. ICU also drops the
 * decimals of some whose ISO unit is 2 (the rupiah, the forint); those keep two, as ISO says. The
 * three-decimal dinars and rials (BHD, JOD, KWD, LYD, OMR, TND) keep two: amounts are stored to the cent.
 */
const ZERO_DECIMAL: ReadonlySet<string> = new Set([
  'BIF', 'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF',
  'XPF',
]);

const ROWS: readonly (readonly [code: string, name: string, plural: string, symbol: string])[] = [
  ['USD', 'US dollar', 'dollars', 'US$'],
  ['EUR', 'Euro', 'euros', '€'],
  ['GBP', 'British pound', 'pounds', '£'],
  ['MYR', 'Malaysian ringgit', 'ringgit', 'RM'],
  ['SGD', 'Singapore dollar', 'Singapore dollars', 'S$'],
  ['AUD', 'Australian dollar', 'Australian dollars', 'A$'],
  ['CAD', 'Canadian dollar', 'Canadian dollars', 'CA$'],
  ['JPY', 'Japanese yen', 'yen', '¥'],
  ['CNY', 'Chinese yuan', 'yuan', 'CN¥'],
  ['INR', 'Indian rupee', 'Indian rupees', '₹'],
  ['AFN', 'Afghan Afghani', 'Afghan Afghanis', '؋'],
  ['ALL', 'Albanian lek', 'Albanian lekë', 'ALL'],
  ['DZD', 'Algerian dinar', 'Algerian dinars', 'DZD'],
  ['AOA', 'Angolan kwanza', 'Angolan kwanzas', 'Kz'],
  ['ARS', 'Argentine peso', 'Argentine pesos', 'ARS'],
  ['AMD', 'Armenian dram', 'Armenian drams', '֏'],
  ['AWG', 'Aruban florin', 'Aruban florin', 'AWG'],
  ['AZN', 'Azerbaijani manat', 'Azerbaijani manats', '₼'],
  ['BSD', 'Bahamian dollar', 'Bahamian dollars', 'BSD'],
  ['BHD', 'Bahraini dinar', 'Bahraini dinars', 'BHD'],
  ['BDT', 'Bangladeshi taka', 'Bangladeshi takas', '৳'],
  ['BBD', 'Barbadian dollar', 'Barbadian dollars', 'BBD'],
  ['BYN', 'Belarusian ruble', 'Belarusian rubles', 'BYN'],
  ['BZD', 'Belize dollar', 'Belize dollars', 'BZD'],
  ['BMD', 'Bermudan dollar', 'Bermudan dollars', 'BMD'],
  ['BTN', 'Bhutanese ngultrum', 'Bhutanese ngultrums', 'BTN'],
  ['BOB', 'Bolivian boliviano', 'Bolivian bolivianos', 'Bs'],
  ['BAM', 'Bosnia-Herzegovina convertible mark', 'Bosnia-Herzegovina convertible marks', 'BAM'],
  ['BWP', 'Botswanan pula', 'Botswanan pulas', 'BWP'],
  ['BRL', 'Brazilian real', 'Brazilian reals', 'R$'],
  ['BND', 'Brunei dollar', 'Brunei dollars', 'B$'],
  ['BGN', 'Bulgarian lev', 'Bulgarian leva', 'BGN'],
  ['BIF', 'Burundian franc', 'Burundian francs', 'BIF'],
  ['KHR', 'Cambodian riel', 'Cambodian riels', '៛'],
  ['CVE', 'Cape Verdean escudo', 'Cape Verdean escudos', 'CVE'],
  ['KYD', 'Cayman Islands dollar', 'Cayman Islands dollars', 'KYD'],
  ['XAF', 'Central African CFA franc', 'Central African CFA francs', 'XAF'],
  ['XPF', 'CFP franc', 'CFP francs', 'XPF'],
  ['CLP', 'Chilean peso', 'Chilean pesos', 'CLP'],
  ['COP', 'Colombian peso', 'Colombian pesos', 'COP'],
  ['KMF', 'Comorian franc', 'Comorian francs', 'KMF'],
  ['CDF', 'Congolese franc', 'Congolese francs', 'CDF'],
  ['CRC', 'Costa Rican colón', 'Costa Rican colóns', '₡'],
  ['CUP', 'Cuban peso', 'Cuban pesos', 'CUP'],
  ['CZK', 'Czech koruna', 'Czech korunas', 'Kč'],
  ['DKK', 'Danish krone', 'Danish kroner', 'DKK'],
  ['DJF', 'Djiboutian franc', 'Djiboutian francs', 'DJF'],
  ['DOP', 'Dominican peso', 'Dominican pesos', 'DOP'],
  ['XCD', 'East Caribbean dollar', 'East Caribbean dollars', 'EC$'],
  ['EGP', 'Egyptian pound', 'Egyptian pounds', 'E£'],
  ['ERN', 'Eritrean nakfa', 'Eritrean nakfas', 'ERN'],
  ['ETB', 'Ethiopian birr', 'Ethiopian birrs', 'ETB'],
  ['FKP', 'Falkland Islands pound', 'Falkland Islands pounds', 'FKP'],
  ['FJD', 'Fijian dollar', 'Fijian dollars', 'FJD'],
  ['GMD', 'Gambian dalasi', 'Gambian dalasis', 'GMD'],
  ['GEL', 'Georgian lari', 'Georgian laris', '₾'],
  ['GHS', 'Ghanaian cedi', 'Ghanaian cedis', 'GH₵'],
  ['GIP', 'Gibraltar pound', 'Gibraltar pounds', 'GIP'],
  ['GTQ', 'Guatemalan quetzal', 'Guatemalan quetzals', 'GTQ'],
  ['GNF', 'Guinean franc', 'Guinean francs', 'GNF'],
  ['GYD', 'Guyanaese dollar', 'Guyanaese dollars', 'GYD'],
  ['HTG', 'Haitian gourde', 'Haitian gourdes', 'HTG'],
  ['HNL', 'Honduran lempira', 'Honduran lempiras', 'HNL'],
  ['HKD', 'Hong Kong dollar', 'Hong Kong dollars', 'HK$'],
  ['HUF', 'Hungarian forint', 'Hungarian forints', 'Ft'],
  ['ISK', 'Icelandic króna', 'Icelandic krónur', 'ISK'],
  ['IDR', 'Indonesian rupiah', 'rupiah', 'Rp'],
  ['IRR', 'Iranian rial', 'Iranian rials', 'IRR'],
  ['IQD', 'Iraqi dinar', 'Iraqi dinars', 'IQD'],
  ['ILS', 'Israeli new shekel', 'Israeli new shekels', '₪'],
  ['JMD', 'Jamaican dollar', 'Jamaican dollars', 'JMD'],
  ['JOD', 'Jordanian dinar', 'Jordanian dinars', 'JOD'],
  ['KZT', 'Kazakhstani tenge', 'Kazakhstani tenges', '₸'],
  ['KES', 'Kenyan shilling', 'Kenyan shillings', 'KES'],
  ['KWD', 'Kuwaiti dinar', 'Kuwaiti dinars', 'KWD'],
  ['KGS', 'Kyrgyz som', 'Kyrgyz soms', 'KGS'],
  ['LAK', 'Laotian kip', 'Laotian kips', '₭'],
  ['LBP', 'Lebanese pound', 'Lebanese pounds', 'L£'],
  ['LSL', 'Lesotho loti', 'Lesotho lotis', 'LSL'],
  ['LRD', 'Liberian dollar', 'Liberian dollars', 'LRD'],
  ['LYD', 'Libyan dinar', 'Libyan dinars', 'LYD'],
  ['MOP', 'Macanese pataca', 'Macanese patacas', 'MOP'],
  ['MKD', 'Macedonian denar', 'Macedonian denari', 'MKD'],
  ['MGA', 'Malagasy ariary', 'Malagasy ariaries', 'Ar'],
  ['MWK', 'Malawian kwacha', 'Malawian kwachas', 'MWK'],
  ['MVR', 'Maldivian rufiyaa', 'Maldivian rufiyaas', 'MVR'],
  ['MRU', 'Mauritanian ouguiya', 'Mauritanian ouguiyas', 'MRU'],
  ['MUR', 'Mauritian rupee', 'Mauritian rupees', 'MUR'],
  ['MXN', 'Mexican peso', 'Mexican pesos', 'MX$'],
  ['MDL', 'Moldovan leu', 'Moldovan lei', 'MDL'],
  ['MNT', 'Mongolian tugrik', 'Mongolian tugriks', '₮'],
  ['MAD', 'Moroccan dirham', 'Moroccan dirhams', 'MAD'],
  ['MZN', 'Mozambican metical', 'Mozambican meticals', 'MZN'],
  ['MMK', 'Myanmar kyat', 'Myanmar kyats', 'MMK'],
  ['NAD', 'Namibian dollar', 'Namibian dollars', 'NAD'],
  ['NPR', 'Nepalese rupee', 'Nepalese rupees', 'NPR'],
  ['ANG', 'Netherlands Antillean guilder', 'Netherlands Antillean guilders', 'ANG'],
  ['TWD', 'New Taiwan dollar', 'New Taiwan dollars', 'NT$'],
  ['NZD', 'New Zealand dollar', 'New Zealand dollars', 'NZ$'],
  ['NIO', 'Nicaraguan córdoba', 'Nicaraguan córdobas', 'C$'],
  ['NGN', 'Nigerian naira', 'Nigerian nairas', '₦'],
  ['KPW', 'North Korean won', 'North Korean won', 'KPW'],
  ['NOK', 'Norwegian krone', 'Norwegian kroner', 'NOK'],
  ['OMR', 'Omani rial', 'Omani rials', 'OMR'],
  ['PKR', 'Pakistani rupee', 'Pakistani rupees', 'PKR'],
  ['PAB', 'Panamanian balboa', 'Panamanian balboas', 'PAB'],
  ['PGK', 'Papua New Guinean kina', 'Papua New Guinean kina', 'PGK'],
  ['PYG', 'Paraguayan guarani', 'Paraguayan guaranis', '₲'],
  ['PEN', 'Peruvian sol', 'Peruvian soles', 'PEN'],
  ['PHP', 'Philippine peso', 'Philippine pesos', '₱'],
  ['PLN', 'Polish zloty', 'Polish zlotys', 'zł'],
  ['QAR', 'Qatari riyal', 'Qatari riyals', 'QAR'],
  ['RON', 'Romanian leu', 'Romanian lei', 'lei'],
  ['RUB', 'Russian ruble', 'Russian rubles', '₽'],
  ['RWF', 'Rwandan franc', 'Rwandan francs', 'RWF'],
  ['SVC', 'Salvadoran colón', 'Salvadoran colones', 'SVC'],
  ['WST', 'Samoan tala', 'Samoan tala', 'WST'],
  ['STN', 'São Tomé & Príncipe dobra', 'São Tomé & Príncipe dobras', 'Db'],
  ['SAR', 'Saudi riyal', 'Saudi riyals', 'SAR'],
  ['RSD', 'Serbian dinar', 'Serbian dinars', 'RSD'],
  ['SCR', 'Seychellois rupee', 'Seychellois rupees', 'SCR'],
  ['SLE', 'Sierra Leonean leone', 'Sierra Leonean leones', 'SLE'],
  ['SBD', 'Solomon Islands dollar', 'Solomon Islands dollars', 'SBD'],
  ['SOS', 'Somali shilling', 'Somali shillings', 'SOS'],
  ['ZAR', 'South African rand', 'South African rand', 'ZAR'],
  ['KRW', 'South Korean won', 'South Korean won', '₩'],
  ['SSP', 'South Sudanese pound', 'South Sudanese pounds', 'SSP'],
  ['LKR', 'Sri Lankan rupee', 'Sri Lankan rupees', 'LKR'],
  ['SHP', 'St. Helena pound', 'St. Helena pounds', 'SHP'],
  ['SDG', 'Sudanese pound', 'Sudanese pounds', 'SDG'],
  ['SRD', 'Surinamese dollar', 'Surinamese dollars', 'SRD'],
  ['SZL', 'Swazi lilangeni', 'Swazi emalangeni', 'SZL'],
  ['SEK', 'Swedish krona', 'Swedish kronor', 'SEK'],
  ['CHF', 'Swiss franc', 'Swiss francs', 'CHF'],
  ['SYP', 'Syrian pound', 'Syrian pounds', 'SYP'],
  ['TJS', 'Tajikistani somoni', 'Tajikistani somonis', 'TJS'],
  ['TZS', 'Tanzanian shilling', 'Tanzanian shillings', 'TZS'],
  ['THB', 'Thai baht', 'baht', '฿'],
  ['TOP', 'Tongan paʻanga', 'Tongan paʻanga', 'T$'],
  ['TTD', 'Trinidad & Tobago dollar', 'Trinidad & Tobago dollars', 'TTD'],
  ['TND', 'Tunisian dinar', 'Tunisian dinars', 'TND'],
  ['TRY', 'Turkish lira', 'lira', '₺'],
  ['TMT', 'Turkmenistani manat', 'Turkmenistani manat', 'TMT'],
  ['AED', 'UAE dirham', 'UAE dirhams', 'AED'],
  ['UGX', 'Ugandan shilling', 'Ugandan shillings', 'UGX'],
  ['UAH', 'Ukrainian hryvnia', 'Ukrainian hryvnias', '₴'],
  ['UYU', 'Uruguayan peso', 'Uruguayan pesos', 'UYU'],
  ['UZS', 'Uzbekistani som', 'Uzbekistani som', 'UZS'],
  ['VUV', 'Vanuatu vatu', 'Vanuatu vatus', 'VUV'],
  ['VES', 'Venezuelan bolívar', 'Venezuelan bolívars', 'VES'],
  ['VND', 'Vietnamese dong', 'Vietnamese dong', '₫'],
  ['XOF', 'West African CFA franc', 'West African CFA francs', 'XOF'],
  ['YER', 'Yemeni rial', 'Yemeni rials', 'YER'],
  ['ZMW', 'Zambian kwacha', 'Zambian kwachas', 'ZMW'],
  ['ZWG', 'Zimbabwean gold', 'Zimbabwean gold', 'ZWG'],
];

export const CURRENCIES: readonly Currency[] = ROWS.map(([code, name, plural, symbol]) => ({
  code,
  name,
  plural,
  symbol,
  decimals: ZERO_DECIMAL.has(code) ? 0 : 2,
}));

const BY_CODE = new Map(CURRENCIES.map((currency) => [currency.code, currency]));

/** The table's row for a code, any case; a code it lacks reads as itself, with two decimals. */
export function currencyInfo(code: string): Currency {
  const upper = code.trim().toUpperCase();
  return BY_CODE.get(upper) ?? { code: upper, name: upper, plural: upper, symbol: upper, decimals: 2 };
}

/** A code the table holds, from text such as an AI's reading ("myr", "MYR"); "US$", "RM" or an unknown code is none. */
export function knownCurrencyCode(text: string | null | undefined): string | null {
  const upper = text?.trim().toUpperCase() ?? '';
  return BY_CODE.has(upper) ? upper : null;
}

/**
 * `apps/backend/internal/chat/currencies.json`, byte for byte: each code's symbol and decimals, so the
 * gateway writes money as `formatMoney` does. Rewrite it with `pnpm --filter @repo/core gen:currencies`.
 */
export function currenciesJson(): string {
  return `${JSON.stringify(CURRENCIES.map(({ code, symbol, decimals }) => ({ code, symbol, decimals })), null, 2)}\n`;
}
