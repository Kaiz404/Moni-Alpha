/**
 * The backend's number check (apps/backend/internal/chat/money.go) in TypeScript: the snapshot as the
 * model sees it, the amounts a text quotes, and the amounts a reply quotes that no source states.
 * Kept line for line with the Go so the eval scores what the gateway enforces.
 */

const MINUS = '−';
type Rounding = 'cents' | 'whole';

const MONEY_KEYS: Record<string, Rounding> = {
  amount: 'cents',
  avgDailyExpenseCurrentMonth: 'cents',
  avgDailyExpensePreviousMonth: 'cents',
  billsTotal: 'cents',
  changeLast30Days: 'cents',
  dailyExpense: 'cents',
  expenseCurrentMonthToDate: 'cents',
  expensePreviousCalendarMonth: 'cents',
  expenseTotal: 'cents',
  incomeTotal: 'cents',
  liquid: 'cents',
  net: 'cents',
  spendDiningOutLike: 'cents',
  spendGroceryLike: 'cents',
  spendOther: 'cents',
  spentTotal: 'cents',
  startBalance: 'cents',
  budgetAmount: 'whole',
  remaining: 'whole',
  low: 'whole',
  likely: 'whole',
  high: 'whole',
  worstCaseAfter: 'whole',
  likelyAfter: 'whole',
};

function groupThousands(digits: string): string {
  const [whole, fraction] = digits.split('.');
  const grouped = whole!.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction === undefined ? grouped : `${grouped}.${fraction}`;
}

function formatMoney(value: number, currency: string, rounding: Rounding): string {
  const magnitude = Math.abs(value);
  const digits = rounding === 'whole' ? String(Math.floor(magnitude)) : magnitude.toFixed(2);
  const sign = value < 0 && digits.replace(/[0.]/g, '') !== '' ? MINUS : '';
  return currency === 'MYR' ? `${sign}RM${groupThousands(digits)}` : `${sign}${currency} ${groupThousands(digits)}`;
}

function formatAmounts(node: unknown, currency: string, key: string): unknown {
  if (Array.isArray(node)) return node.map((child) => formatAmounts(child, currency, key));
  if (node && typeof node === 'object')
    return Object.fromEntries(Object.entries(node).map(([k, child]) => [k, formatAmounts(child, currency, k)]));
  if (typeof node === 'number' && MONEY_KEYS[key]) return formatMoney(node, currency, MONEY_KEYS[key]!);
  return node;
}

/** The snapshot as `modelSnapshot` rewrites it for the model: every amount a glossary string. */
export function modelSnapshot(snapshot: unknown): string {
  const s = snapshot as { currencies?: Record<string, unknown> };
  if (!s || typeof s !== 'object' || !s.currencies || typeof s.currencies !== 'object') return JSON.stringify(snapshot);
  const currencies = Object.fromEntries(
    Object.entries(s.currencies).map(([code, block]) => [code, formatAmounts(block, code.toUpperCase(), '')]),
  );
  return JSON.stringify({ ...s, currencies });
}

const NUMBER = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?`;
const APP_AMOUNT = new RegExp(String.raw`(?:\bRM|\b([A-Z]{3}) )(${NUMBER})\b(?:[^%]|$)`, 'gd');
const SYMBOL_AMOUNT = new RegExp(String.raw`(US\$|S\$|B\$|A\$|C\$|NZ\$|HK\$|€|£|¥|₹|฿|₱|₩)(${NUMBER})\b(?:[^%]|$)`, 'gd');

const SYMBOL_CURRENCY: Record<string, string> = {
  US$: 'USD',
  S$: 'SGD',
  B$: 'BND',
  A$: 'AUD',
  C$: 'CAD',
  NZ$: 'NZD',
  HK$: 'HKD',
  '€': 'EUR',
  '£': 'GBP',
  '¥': 'JPY',
  '₹': 'INR',
  '฿': 'THB',
  '₱': 'PHP',
  '₩': 'KRW',
};

const COMMON_CURRENCIES = new Set(
  'AUD BND CAD CHF CNY EUR GBP HKD IDR INR JPY KRW MYR NZD PHP SGD THB TWD USD VND'.split(' '),
);

/** An amount: its currency and value in hundredths, sign aside. */
export type Amount = { currency: string; minor: number };

const key = (a: Amount) => `${a.currency} ${a.minor}`;

function toAmount(currency: string, number: string): Amount | null {
  const value = Number.parseFloat(number.replaceAll(',', ''));
  return Number.isFinite(value) ? { currency, minor: Math.round(value * 100) } : null;
}

/** Every amount a text quotes, written the app's way ("RM1,116.20", "SGD 78.40", "S$78.40", "€9.50"). */
export function amountsIn(text: string): Amount[] {
  const out: Amount[] = [];
  for (const m of text.matchAll(APP_AMOUNT)) {
    const a = toAmount(m[1] ?? 'MYR', m[2]!);
    if (a) out.push(a);
  }
  for (const m of text.matchAll(SYMBOL_AMOUNT)) {
    const a = toAmount(SYMBOL_CURRENCY[m[1]!]!, m[2]!);
    if (a) out.push(a);
  }
  return out;
}

/** The amounts in `reply` that no source states, sign aside, as `UngroundedAmounts` finds them. */
export function ungroundedAmounts(reply: string, sources: readonly string[]): string[] {
  const known = new Set<string>();
  const currencies = new Set<string>();
  for (const source of sources)
    for (const a of amountsIn(source)) {
      known.add(key(a));
      currencies.add(a.currency);
    }
  const missing: string[] = [];
  for (const pattern of [APP_AMOUNT, SYMBOL_AMOUNT])
    for (const m of reply.matchAll(pattern)) {
      const quoted = reply.slice(m.index, m.indices![2]![1]);
      const a = amountsIn(quoted)[0];
      if (!a || known.has(key(a)) || !(COMMON_CURRENCIES.has(a.currency) || currencies.has(a.currency))) continue;
      missing.push(quoted.trim());
    }
  return missing;
}

/** Whether `reply` quotes `want`, sign aside and in any of the app's ways of writing it. */
export function quotes(reply: string, want: Amount): boolean {
  return amountsIn(reply).some((a) => a.currency === want.currency && a.minor === want.minor);
}
