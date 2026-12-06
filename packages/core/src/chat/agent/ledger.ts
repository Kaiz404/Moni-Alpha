import type { CurrencyCode } from '@repo/types';
import { z } from 'zod/v4';

import {
  addDays,
  firstDayOf,
  lastDayOf,
  monthOf,
  shiftMonth,
  weekday,
  type DayKey,
} from '../../calendar';
import { formatMoney, formatSignedMoney, monthName, weekdayShort } from '../../glossary';
import { countsAsSpending, countsAsIncome, spendOf } from '../../ledger';
import { receiptDetails } from '../../receipts';
import { buildMoneyMonth, moneyLedger, type MoneyMonth } from '../../money-month/month';
import { filterActivity } from '../../read-model/activity-filter';
import { mondayOf } from '../../read-model/category-periods';
import { merchantKey, merchantName } from '../../read-model/merchants';
import { NO_CATEGORY_NAME } from '../../read-model/report';
import { debtsWithBalance, userCategoriesById, walletsForUser } from '../../read-model/selections';
import type { FinanceCategory, FinanceTransaction, FinanceWallet } from '../../read-model/types';
import type { ToolContext } from './types';

/** The most rows any tool sends the model. */
export const MAX_ROWS = 20;

export const dayKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const monthKeySchema = z.string().regex(/^\d{4}-\d{2}$/);
export const currencySchema = z
  .string()
  .regex(/^[A-Z]{3}$/)
  .describe('Three-letter ISO code. Default: the main currency.');

export const PERIODS = [
  'today',
  'yesterday',
  'this_week',
  'last_week',
  'this_weekend',
  'last_weekend',
  'this_month',
  'last_month',
  'last_7d',
  'last_30d',
  'last_90d',
  'this_year',
  'last_year',
] as const;

export const periodSchema = z
  .union([z.enum(PERIODS), monthKeySchema])
  .describe(
    "A named period, or a month as YYYY-MM. Weeks run Monday to Sunday; this_* periods end today. A weekend is Saturday and Sunday: this_weekend is this week's (on a Sunday, yesterday and today), last_weekend the one before.",
  );

export const rangeFields = {
  period: periodSchema.optional(),
  from: dayKeySchema
    .optional()
    .describe('First day, YYYY-MM-DD, included. Narrows period when both are given.'),
  to: dayKeySchema.optional().describe('Last day, YYYY-MM-DD, included.'),
};

export const rowFilterFields = {
  type: z
    .enum(['expense', 'income', 'transfer', 'all'])
    .optional()
    .describe('Default expense for totals, all for search.'),
  categoryIds: z
    .array(z.string())
    .max(MAX_ROWS)
    .optional()
    .describe('Category ids from get_context.'),
  excludeCategoryIds: z.array(z.string()).max(MAX_ROWS).optional(),
  walletIds: z.array(z.string()).max(MAX_ROWS).optional().describe('Wallet ids from get_context.'),
  merchant: z
    .union([z.string().max(80), z.array(z.string().max(80)).min(1).max(MAX_ROWS)])
    .optional()
    .describe(
      'Part of the merchant name, any case; a list matches any of them, e.g. ["Lau Pa Sat","Uniqlo"].',
    ),
  text: z
    .string()
    .max(80)
    .optional()
    .describe('Part of the merchant, description, note or category name.'),
  minAmount: z.number().nonnegative().optional().describe('In the currency, e.g. 25.5.'),
  maxAmount: z.number().nonnegative().optional(),
  currency: currencySchema.optional(),
  hasReceipt: z.boolean().optional(),
  includeExcluded: z
    .boolean()
    .optional()
    .describe(
      'Also rows kept out of totals: balance fixes and debt cash. Default false, so totals match the app.',
    ),
};

export const txFilterSchema = z.strictObject({ ...rangeFields, ...rowFilterFields });
export type TxFilter = z.infer<typeof txFilterSchema>;
export type RowFilter = Omit<TxFilter, keyof typeof rangeFields>;
export type Period = z.infer<typeof periodSchema>;

/** Local days, both ends included; null ends are open. */
export type DayRange = { from: DayKey | null; to: DayKey | null };

/** The days a named period covers on `today`. */
export function periodRange(period: Period, today: DayKey): { from: DayKey; to: DayKey } {
  const month = monthOf(today);
  const monday = mondayOf(today);
  const year = today.slice(0, 4);
  switch (period) {
    case 'today':
      return { from: today, to: today };
    case 'yesterday':
      return { from: addDays(today, -1), to: addDays(today, -1) };
    case 'this_week':
      return { from: monday, to: today };
    case 'last_week':
      return { from: addDays(monday, -7), to: addDays(monday, -1) };
    case 'this_weekend': {
      const saturday = addDays(monday, 5);
      return { from: saturday, to: today >= saturday ? today : addDays(saturday, 1) };
    }
    case 'last_weekend':
      return { from: addDays(monday, -2), to: addDays(monday, -1) };
    case 'this_month':
      return { from: firstDayOf(month), to: today };
    case 'last_month':
      return { from: firstDayOf(shiftMonth(month, -1)), to: lastDayOf(shiftMonth(month, -1)) };
    case 'last_7d':
      return { from: addDays(today, -6), to: today };
    case 'last_30d':
      return { from: addDays(today, -29), to: today };
    case 'last_90d':
      return { from: addDays(today, -89), to: today };
    case 'this_year':
      return { from: `${year}-01-01`, to: today };
    case 'last_year':
      return { from: `${Number(year) - 1}-01-01`, to: `${Number(year) - 1}-12-31` };
    default:
      return { from: firstDayOf(period), to: lastDayOf(period) };
  }
}

export function resolveRange(
  { period, from, to }: Pick<TxFilter, 'period' | 'from' | 'to'>,
  today: DayKey,
): DayRange {
  const base: DayRange = period ? periodRange(period, today) : { from: null, to: null };
  return {
    from: from && (!base.from || from > base.from) ? from : base.from,
    to: to && (!base.to || to < base.to) ? to : base.to,
  };
}

export function rangeLabel({ from, to }: DayRange): string {
  if (!from && !to) return 'all time';
  if (from === to) return from!;
  return `${from ?? 'start'} to ${to ?? 'today'}`;
}

/** One user's ledger with the names the app shows, read once per tool call. */
export type AgentLedger = {
  ctx: ToolContext;
  today: DayKey;
  mainCurrency: CurrencyCode;
  /** The user's transactions, newest first. */
  transactions: FinanceTransaction[];
  categories: Record<string, FinanceCategory>;
  categoryNames: Record<string, string>;
  wallets: FinanceWallet[];
  walletNames: Record<string, string>;
  dayOf(tx: FinanceTransaction): DayKey;
  merchantOf(tx: FinanceTransaction): string;
  categoryOf(tx: FinanceTransaction): string;
};

export function agentLedger(ctx: ToolContext): AgentLedger {
  const { projection, userId, calendar } = ctx;
  const categories = userCategoriesById(projection.categoriesById, userId);
  const categoryNames = Object.fromEntries(Object.values(categories).map((c) => [c.id, c.name]));
  const allWallets = Object.values(projection.walletsById).filter((w) => w.userId === userId);
  const days = new Map<string, DayKey>();
  const aliases = ctx.aliases ?? [];
  const transactions = Object.values(projection.transactionsById)
    .filter((tx) => tx.userId === userId)
    .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate) || a.id.localeCompare(b.id));
  return {
    ctx,
    today: calendar.dayKey(ctx.now),
    mainCurrency: ctx.mainCurrency as CurrencyCode,
    transactions,
    categories,
    categoryNames,
    wallets: walletsForUser(projection.walletsById, userId),
    walletNames: Object.fromEntries(allWallets.map((w) => [w.id, w.name])),
    dayOf(tx) {
      let day = days.get(tx.id);
      if (!day) days.set(tx.id, (day = calendar.dayKey(tx.transactionDate)));
      return day;
    },
    merchantOf: (tx) =>
      clip(merchantName(tx.merchant, aliases) ?? tx.description ?? 'No merchant', 60),
    categoryOf: (tx) =>
      tx.categoryId ? (categoryNames[tx.categoryId] ?? NO_CATEGORY_NAME) : NO_CATEGORY_NAME,
  };
}

/** A short FNV-1a hash, in base 36. */
export function shortHash(text: string): string {
  let hash = 0x811c9dc5;
  for (const char of text) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

export function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** Whether a row counts for `type`: excluded rows stay out unless asked for, as in every app total. */
function countsAs(
  tx: FinanceTransaction,
  type: NonNullable<TxFilter['type']>,
  includeExcluded: boolean,
): boolean {
  if (type !== 'all' && tx.type !== type) return false;
  if (includeExcluded) return true;
  return (
    countsAsSpending(tx) || countsAsIncome(tx) || (tx.type === 'transfer' && !tx.analysisExcluded)
  );
}

const toMinor = (amount: number) => Math.round(amount * 100);

/** The rows a filter picks, newest first, in one currency. */
export function selectRows(
  ledger: AgentLedger,
  filter: RowFilter,
  range: DayRange,
  defaultType: NonNullable<TxFilter['type']>,
): FinanceTransaction[] {
  const type = filter.type ?? defaultType;
  const currency = (filter.currency ?? ledger.mainCurrency) as CurrencyCode;
  const merchants = (
    typeof filter.merchant === 'string' ? [filter.merchant] : (filter.merchant ?? [])
  )
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);
  const categories = filter.categoryIds?.length ? new Set(filter.categoryIds) : null;
  const without = new Set(filter.excludeCategoryIds ?? []);
  const min = filter.minAmount === undefined ? null : toMinor(filter.minAmount);
  const max = filter.maxAmount === undefined ? null : toMinor(filter.maxAmount);
  return filterActivity(ledger.transactions, {
    query: filter.text ?? '',
    walletIds: filter.walletIds ?? [],
    mainCurrency: currency,
    kind: type,
    categoryNames: ledger.categoryNames,
  }).filter((tx) => {
    const day = ledger.dayOf(tx);
    const amount = Number(tx.amountMinor);
    return (
      countsAs(tx, type, filter.includeExcluded ?? false) &&
      (!range.from || day >= range.from) &&
      (!range.to || day <= range.to) &&
      (!categories || (tx.categoryId !== null && categories.has(tx.categoryId))) &&
      !(tx.categoryId && without.has(tx.categoryId)) &&
      (!merchants.length ||
        merchants.some(
          (merchant) =>
            ledger.merchantOf(tx).toLowerCase().includes(merchant) ||
            (tx.merchant ?? '').toLowerCase().includes(merchant),
        )) &&
      (min === null || amount >= min) &&
      (max === null || amount <= max) &&
      (filter.hasReceipt === undefined || !!tx.receiptImageUrl === filter.hasReceipt)
    );
  });
}

/** The rows a filter picks, newest first: in its currency, or in every currency when it names none. */
export function selectRowsAnyCurrency(
  ledger: AgentLedger,
  filter: RowFilter,
  range: DayRange,
  defaultType: NonNullable<TxFilter['type']>,
): FinanceTransaction[] {
  if (filter.currency) return selectRows(ledger, filter, range, defaultType);
  const picked = new Set(
    [...new Set(ledger.transactions.map((tx) => tx.currency))].flatMap((currency) =>
      selectRows(ledger, { ...filter, currency }, range, defaultType).map((tx) => tx.id),
    ),
  );
  return ledger.transactions.filter((tx) => picked.has(tx.id));
}

/** Money out, in and moved, kept apart: one total never mixes them. */
export const TYPE_TOTALS = {
  spent: 'expense',
  received: 'income',
  transferred: 'transfer',
} as const;

/** Each type's total among rows of one currency, leaving out the types with none. */
export function typeTotals(
  rows: readonly FinanceTransaction[],
  currency: string,
): Partial<Record<keyof typeof TYPE_TOTALS, string>> {
  return Object.fromEntries(
    Object.entries(TYPE_TOTALS).flatMap(([key, type]) => {
      const minor = sumMinor(rows.filter((tx) => tx.type === type));
      return minor ? [[key, money(minor, currency)]] : [];
    }),
  );
}

export type OtherCurrency = { currency: string; count: number; total?: string } & Partial<
  Record<keyof typeof TYPE_TOTALS, string>
>;

/**
 * The same filter in the other currencies, so the model can say "and S$78.40 in SGD". Every type
 * at once is totalled per type, as in the asked currency.
 */
export function otherCurrencies(
  ledger: AgentLedger,
  filter: RowFilter,
  range: DayRange,
  defaultType: NonNullable<TxFilter['type']>,
): OtherCurrency[] {
  const asked = filter.currency ?? ledger.mainCurrency;
  const everyType = (filter.type ?? defaultType) === 'all';
  const currencies = new Set(ledger.transactions.map((tx) => tx.currency));
  currencies.delete(asked);
  return [...currencies].sort().flatMap((currency) => {
    const rows = selectRows(ledger, { ...filter, currency }, range, defaultType);
    if (!rows.length) return [];
    return [
      everyType
        ? { currency, ...typeTotals(rows, currency), count: rows.length }
        : { currency, total: money(sumMinor(rows), currency), count: rows.length },
    ];
  });
}

/** Spending counts your share of a split bill; everything else counts its amount. */
export const sumMinor = (rows: readonly FinanceTransaction[]) =>
  rows.reduce((sum, row) => sum + Number(spendOf(row)), 0);

export const money = (minor: number, currency: string) => formatMoney(minor, currency);

/** "+RM12.00", "−RM3.50", "RM0.00". */
export function signedMoney(minor: number, currency: string): string {
  return `${minor > 0 ? '+' : ''}${formatMoney(minor, currency)}`;
}

/** "25%" of a whole, or null without one. */
export function share(part: number, whole: number): string | null {
  return whole === 0 ? null : `${Math.round((part / whole) * 100)}%`;
}

/** "+12%" or "−8%" from `before` to `after`, or null when there was nothing before. */
export function percentChange(after: number, before: number): string | null {
  if (before === 0) return null;
  const pct = Math.round(((after - before) / Math.abs(before)) * 100);
  return `${pct > 0 ? '+' : pct < 0 ? '−' : ''}${Math.abs(pct)}%`;
}

/**
 * A transaction row as the model sees it. `capRows` counts rows by this shape, an object with a
 * string id, date and amount, so a row survives spreads and copies and no tool can slip past the cap.
 */
export type RowShape = { id: string; date: string; amount: string };

function isRow(value: unknown): value is RowShape {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === 'string' && typeof row.date === 'string' && typeof row.amount === 'string'
  );
}

/**
 * The result with at most MAX_ROWS transaction rows in all, the rest dropped and counted in
 * `rowsNotSent`. The one place the model's row limit holds, whatever a tool returns.
 */
export function capRows(result: unknown): unknown {
  let room = MAX_ROWS;
  let dropped = 0;
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value))
      return value.flatMap((item: unknown) => {
        if (isRow(item)) {
          if (room === 0) {
            dropped += 1;
            return [];
          }
          room -= 1;
        }
        return [walk(item)];
      });
    if (value && typeof value === 'object')
      return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, walk(v)]));
    return value;
  };
  const capped = walk(result);
  return dropped && capped && typeof capped === 'object' && !Array.isArray(capped)
    ? { ...capped, rowsNotSent: dropped }
    : capped;
}

/** A row as the model sees it: ids to pass to drafts, money already written out. */
export function rowView(ledger: AgentLedger, tx: FinanceTransaction) {
  const view = {
    id: tx.id,
    date: ledger.dayOf(tx),
    weekday: weekdayShort(ledger.dayOf(tx)),
    type: tx.type,
    amount: formatSignedMoney(tx.type, Number(tx.amountMinor), tx.currency),
    merchant: ledger.merchantOf(tx),
    category: ledger.categoryOf(tx),
    wallet: ledger.walletNames[tx.walletId] ?? 'Unknown wallet',
    ...(tx.notes ? { note: clip(tx.notes, 80) } : {}),
    ...(tx.receiptImageUrl || receiptDetails(tx) ? { receipt: true } : {}),
    ...(receiptDetails(tx) ? { receiptItems: receiptDetails(tx)!.lines.length } : {}),
    ...(tx.splitId
      ? { split: true, yourShare: formatSignedMoney(tx.type, Number(spendOf(tx)), tx.currency) }
      : {}),
    ...(tx.analysisExcluded || tx.debtActivityId ? { keptOutOfTotals: true } : {}),
  };
  return view satisfies RowShape;
}

export type Dimension = 'category' | 'merchant' | 'wallet' | 'day' | 'week' | 'month' | 'weekday';
export const DIMENSIONS = [
  'category',
  'merchant',
  'wallet',
  'day',
  'week',
  'month',
  'weekday',
] as const;
export const TIME_DIMENSIONS: ReadonlySet<Dimension> = new Set(['day', 'week', 'month', 'weekday']);

/** A row's place along one dimension; keys sort time in order, labels are what the model reads. */
export function dimensionOf(ledger: AgentLedger, dimension: Dimension) {
  return (tx: FinanceTransaction): { key: string; label: string } => {
    const day = ledger.dayOf(tx);
    switch (dimension) {
      case 'category':
        return { key: tx.categoryId ?? 'none', label: ledger.categoryOf(tx) };
      case 'merchant': {
        const name = ledger.merchantOf(tx);
        return { key: merchantKey(name) ?? name, label: name };
      }
      case 'wallet':
        return { key: tx.walletId, label: ledger.walletNames[tx.walletId] ?? 'Unknown wallet' };
      case 'day':
        return { key: day, label: day };
      case 'week': {
        const monday = mondayOf(day);
        return { key: monday, label: `week of ${monday}` };
      }
      case 'month': {
        const month = monthOf(day);
        return { key: month, label: `${monthName(month)} ${month.slice(0, 4)}` };
      }
      case 'weekday':
        return { key: String((weekday(day) + 6) % 7), label: weekdayShort(day) };
    }
  };
}

/** The money month the Budget tab shows, for any month and currency. */
export function moneyMonthOf(ledger: AgentLedger, month: string, currency: string): MoneyMonth {
  const { ctx } = ledger;
  const { projection, userId, now, calendar } = ctx;
  const rows = moneyLedger(
    {
      userId,
      transactions: ledger.transactions,
      categoriesById: projection.categoriesById,
      budgetsById: projection.budgetsById,
      monthlyBudget: ctx.monthlyBudget,
      overrides: ctx.overrides ?? [],
      debts: debtsWithBalance(projection.debtsById, userId, (debtId) =>
        (projection.debtActivityIdsByDebt[debtId] ?? []).flatMap((id) => {
          const activity = projection.debtActivitiesById[id];
          return activity ? [activity] : [];
        }),
      ),
    },
    now,
    calendar,
  );
  return buildMoneyMonth(rows, { month, currency: currency as CurrencyCode, now, calendar });
}
