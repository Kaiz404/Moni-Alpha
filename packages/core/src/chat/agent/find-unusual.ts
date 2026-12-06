import { z } from 'zod/v4';

import { addDays, daysBetween, type DayKey } from '../../calendar';
import { countsAsSpending } from '../../ledger';
import { median } from '../../money-month/recurring';
import { merchantKey } from '../../read-model/merchants';
import type { FinanceTransaction } from '../../read-model/types';
import {
  agentLedger,
  asRow,
  currencySchema,
  money,
  rangeFields,
  rangeLabel,
  resolveRange,
  rowView,
  selectRows,
  sumMinor,
  type AgentLedger,
} from './ledger';
import { defineTool } from './types';

const SHOWN = 5;
const NEW_SHOWN = 10;
/** Two charges this many days apart or closer, same merchant and amount, may be one paid twice. */
const TWICE_WITHIN_DAYS = 3;
/** More close charges than this in a row is a habit, not a mistake. */
const MOST_TIMES = 3;
/** How far before the range to look for the same close charges, which make them a habit. */
const HABIT_DAYS = 90;
/** Rows sent for each charge paid twice; `times` says how many there were. */
const TWICE_ROWS = 2;
/** A charge is unusual at this many times the merchant's middle charge, from at least MERCHANT_HISTORY of them. */
const MERCHANT_TIMES = 2;
const MERCHANT_HISTORY = 3;
/** With too little merchant history, at this many times the category's middle charge, from at least CATEGORY_HISTORY. */
const CATEGORY_TIMES = 3;
const CATEGORY_HISTORY = 5;

/** A row's merchant as one key, so "SPOTIFY P1234" and "Spotify" meet. Read once per row. */
function merchantKeys(ledger: AgentLedger) {
  const keys = new Map<string, string>();
  return (tx: FinanceTransaction): string => {
    let key = keys.get(tx.id);
    if (key === undefined) {
      const name = ledger.merchantOf(tx);
      keys.set(tx.id, (key = merchantKey(name) ?? name.toLowerCase()));
    }
    return key;
  };
}

function groupBy<T>(items: readonly T[], keyOf: (item: T) => string | null): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    if (key !== null) groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return groups;
}

/**
 * Charges that look paid twice: 2 or 3 of the same merchant and amount, each within a few days of
 * the one before, ending in the range. A longer run, or close charges that happened before too, is
 * a habit (a daily toll, a weekly class), not a mistake. Newest first.
 */
function duplicates(
  ledger: AgentLedger,
  oldestFirst: readonly FinanceTransaction[],
  from: DayKey | null,
  merchantOf: (tx: FinanceTransaction) => string,
): FinanceTransaction[][] {
  const runs: FinanceTransaction[][] = [];
  for (const group of groupBy(
    oldestFirst,
    (tx) => `${merchantOf(tx)}|${tx.amountMinor}`,
  ).values()) {
    const close: FinanceTransaction[][] = [];
    let run: FinanceTransaction[] = [];
    for (const tx of [...group, null]) {
      const last = run.at(-1);
      if (!tx || (last && daysBetween(ledger.dayOf(last), ledger.dayOf(tx)) > TWICE_WITHIN_DAYS)) {
        if (run.length > 1) close.push(run);
        run = [];
      }
      if (tx) run.push(tx);
    }
    const only = close.length === 1 ? close[0]! : null;
    if (only && only.length <= MOST_TIMES && (!from || ledger.dayOf(only.at(-1)!) >= from))
      runs.push(only);
  }
  return runs.sort((a, b) => b.at(-1)!.transactionDate.localeCompare(a.at(-1)!.transactionDate));
}

type Unusual = {
  tx: FinanceTransaction;
  usualMinor: number;
  basis: 'merchant' | 'category';
  ratio: number;
};

/** Charges far above what this merchant, or else this category, usually cost before them. */
function unusualCharges(
  rows: readonly FinanceTransaction[],
  spending: readonly FinanceTransaction[],
  merchantOf: (tx: FinanceTransaction) => string,
): Unusual[] {
  const byMerchant = groupBy(spending, merchantOf);
  const byCategory = groupBy(spending, (tx) => tx.categoryId);
  const found: Unusual[] = [];
  for (const tx of rows) {
    const before = (group: readonly FinanceTransaction[] | undefined) =>
      (group ?? []).filter((h) => h.transactionDate < tx.transactionDate);
    const atMerchant = before(byMerchant.get(merchantOf(tx)));
    const inCategory = tx.categoryId ? before(byCategory.get(tx.categoryId)) : [];
    const [basis, past, times] =
      atMerchant.length >= MERCHANT_HISTORY
        ? (['merchant', atMerchant, MERCHANT_TIMES] as const)
        : inCategory.length >= CATEGORY_HISTORY
          ? (['category', inCategory, CATEGORY_TIMES] as const)
          : [null, [], 0];
    if (!basis) continue;
    const usualMinor = median(past.map((h) => Number(h.amountMinor)));
    const amount = Number(tx.amountMinor);
    if (usualMinor > 0 && amount >= times * usualMinor)
      found.push({ tx, usualMinor, basis, ratio: amount / usualMinor });
  }
  return found.sort((a, b) => b.ratio - a.ratio);
}

export const findUnusual = defineTool({
  name: 'find_unusual',
  description:
    'Spending that stands out in a period: the same merchant and amount charged twice within 3 days, charges far above what that merchant or category usually costs, and merchants paid for the first time. Use it for "charged twice", "anything odd", "why so high" and "new places".',
  label: 'Looking for anything unusual',
  kind: 'read',
  input: z.strictObject({
    ...rangeFields,
    currency: currencySchema.optional(),
  }),
  run(ctx, { period, from, to, currency: askedCurrency }) {
    const ledger = agentLedger(ctx);
    const currency = askedCurrency ?? ledger.mainCurrency;
    const range = resolveRange(
      period || from || to ? { period, from, to } : { period: 'last_30d' },
      ledger.today,
    );
    const rows = selectRows(ledger, { currency }, range, 'expense').reverse();
    const history = ledger.transactions
      .filter(
        (tx) =>
          tx.currency === currency &&
          countsAsSpending(tx) &&
          range.from !== null &&
          ledger.dayOf(tx) < range.from,
      )
      .reverse();
    const merchantOf = merchantKeys(ledger);
    const lookback = range.from && addDays(range.from, -HABIT_DAYS);
    const twice = duplicates(
      ledger,
      [...history.filter((tx) => lookback && ledger.dayOf(tx) >= lookback), ...rows],
      range.from,
      merchantOf,
    );
    const unusual = unusualCharges(rows, [...history, ...rows], merchantOf);
    const seen = new Set(history.map(merchantOf));
    const fresh = groupBy(rows, (tx) => (seen.has(merchantOf(tx)) ? null : merchantOf(tx)));
    const m = (minor: number) => money(minor, currency);
    return {
      result: {
        currency,
        range: rangeLabel(range),
        chargedTwice: twice.slice(0, SHOWN).map((run) => ({
          merchant: ledger.merchantOf(run[0]!),
          amount: m(Number(run[0]!.amountMinor)),
          times: run.length,
          rows: run.slice(0, TWICE_ROWS).map((tx) => rowView(ledger, tx)),
        })),
        unusualCharges: unusual.slice(0, SHOWN).map(({ tx, usualMinor, basis }) =>
          asRow({
            ...rowView(ledger, tx),
            usual: m(usualMinor),
            usualFor: basis === 'merchant' ? ledger.merchantOf(tx) : ledger.categoryOf(tx),
          }),
        ),
        newMerchants: history.length
          ? [...fresh.values()].slice(0, NEW_SHOWN).map((txs) => ({
              merchant: ledger.merchantOf(txs[0]!),
              firstDate: ledger.dayOf(txs[0]!),
              count: txs.length,
              spent: m(sumMinor(txs)),
            }))
          : null,
        ...(history.length
          ? { newMerchantCount: fresh.size }
          : { note: 'no spending before this range, so every merchant is new' }),
      },
    };
  },
});
