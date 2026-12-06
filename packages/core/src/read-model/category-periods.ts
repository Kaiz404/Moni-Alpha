import type { CurrencyCode } from '@repo/types';

import {
  addDays,
  type Calendar,
  type DayKey,
  firstDayOf,
  lastDayOf,
  monthOf,
  monthsBetween,
  shiftMonth,
  weekday,
} from '../calendar';
import { monthName, monthShort, shortDate, weekdayShort } from '../glossary';
import { countsAsSpending, spendOf } from '../ledger';
import type { FinanceTransaction } from './types';

/** The periods Home reads spending over (docs/REDESIGN.md § Locked look). One period covers the same days on the hero and the card. */
export type SpendPeriod = 'today' | '7d' | '30d' | 'month' | '90d' | '1y' | 'all';

const PERIOD_LABEL: Record<SpendPeriod, string> = {
  today: 'Today',
  '7d': '7 days',
  '30d': '30 days',
  month: 'This month',
  '90d': '90 days',
  '1y': '1 year',
  all: 'All time',
};

/** The one list both of Home's period pickers offer; each keeps its own choice. */
export const SPEND_PERIODS: readonly { value: SpendPeriod; label: string }[] = (
  ['today', '7d', '30d', 'month', '90d', '1y', 'all'] as const
).map((value) => ({ value, label: PERIOD_LABEL[value] }));

const PERIOD_SAID: Record<SpendPeriod, string> = {
  today: 'today',
  '7d': 'in the last 7 days',
  '30d': 'in the last 30 days',
  month: 'this month',
  '90d': 'in the last 13 weeks',
  '1y': 'in the last 12 months',
  all: 'in all',
};

/** How a screen reader hears a period: "RM46.70 spent in the last 13 weeks". */
export function periodSaid(period: SpendPeriod): string {
  return PERIOD_SAID[period];
}

/** Today's bars on the card: eight blocks of three hours. */
const BLOCK_HOURS = 3;
const BLOCKS = 24 / BLOCK_HOURS;

export function periodLabel(period: SpendPeriod): string {
  return PERIOD_LABEL[period];
}

/** Minor units spent per category on each day; a null category is spending with no category. */
export type CategoryLedger = {
  today: DayKey;
  /** The first day with spending, or null when nothing was spent. */
  firstSpend: DayKey | null;
  days: ReadonlyMap<DayKey, ReadonlyMap<string | null, number>>;
  /** Today's spending by three-hour block of the local clock, midnight first. */
  todayBlocks: readonly ReadonlyMap<string | null, number>[];
  /** The block of `todayBlocks` holding now. */
  nowBlock: number;
};

export type CategoryAmount = { categoryId: string | null; amountMinor: number };

/** Every spend in `currency` up to today, by local day and category. A category not in `categoryIds` reads as no category. */
export function categoryLedger({
  now,
  transactions,
  currency,
  calendar,
  categoryIds,
}: {
  now: Date;
  transactions: readonly FinanceTransaction[];
  currency: CurrencyCode;
  calendar: Calendar;
  categoryIds: Iterable<string>;
}): CategoryLedger {
  const known = new Set(categoryIds);
  const today = calendar.dayKey(now);
  const days = new Map<DayKey, Map<string | null, number>>();
  let firstSpend: DayKey | null = null;
  const todayBlocks = Array.from({ length: BLOCKS }, () => new Map<string | null, number>());
  const blockStarts = todayBlocks.map((_, at) => calendar.wallTime(today, at * BLOCK_HOURS * 3600).getTime());
  const blockAt = (instant: Date) => Math.max(0, blockStarts.filter((start) => start <= instant.getTime()).length - 1);
  for (const transaction of transactions) {
    if (transaction.currency !== currency || !countsAsSpending(transaction)) continue;
    const day = calendar.dayKey(transaction.transactionDate);
    if (day > today) continue;
    const id = transaction.categoryId && known.has(transaction.categoryId) ? transaction.categoryId : null;
    const byCategory = days.get(day) ?? new Map<string | null, number>();
    byCategory.set(id, (byCategory.get(id) ?? 0) + Number(spendOf(transaction)));
    days.set(day, byCategory);
    if (day === today) {
      const block = todayBlocks[blockAt(new Date(transaction.transactionDate))]!;
      block.set(id, (block.get(id) ?? 0) + Number(spendOf(transaction)));
    }
    if (firstSpend === null || day < firstSpend) firstSpend = day;
  }
  return { today, firstSpend, days, todayBlocks, nowBlock: blockAt(now) };
}

/** Monday of the week holding `day`. */
export function mondayOf(day: DayKey): DayKey {
  return addDays(day, -((weekday(day) + 6) % 7));
}

/**
 * The days a period covers, both ends included. 90 days is 13 calendar weeks, 1 year 12 calendar
 * months, This month runs to the month's last day, and All time starts at the first spend.
 */
export function periodDays(ledger: CategoryLedger, period: SpendPeriod): { start: DayKey; end: DayKey } {
  const { today } = ledger;
  switch (period) {
    case 'today':
      return { start: today, end: today };
    case '7d':
      return { start: addDays(today, -6), end: today };
    case '30d':
      return { start: addDays(today, -29), end: today };
    case 'month':
      return { start: firstDayOf(monthOf(today)), end: lastDayOf(monthOf(today)) };
    case '90d':
      return { start: addDays(mondayOf(today), -84), end: today };
    case '1y':
      return { start: firstDayOf(shiftMonth(monthOf(today), -11)), end: today };
    case 'all':
      return { start: ledger.firstSpend ?? today, end: today };
  }
}

/** Spending per category from `start` to `end`, biggest first. */
export function amountsBetween(ledger: CategoryLedger, start: DayKey, end: DayKey): CategoryAmount[] {
  const totals = new Map<string | null, number>();
  for (const [day, byCategory] of ledger.days) {
    if (day < start || day > end) continue;
    for (const [id, minor] of byCategory) totals.set(id, (totals.get(id) ?? 0) + minor);
  }
  return biggestFirst(totals);
}

function biggestFirst(totals: ReadonlyMap<string | null, number>): CategoryAmount[] {
  return [...totals]
    .filter(([, amountMinor]) => amountMinor > 0)
    .map(([categoryId, amountMinor]) => ({ categoryId, amountMinor }))
    .sort((a, b) => b.amountMinor - a.amountMinor || (a.categoryId ?? '').localeCompare(b.categoryId ?? ''));
}

export function totalOf(amounts: readonly CategoryAmount[]): number {
  return amounts.reduce((sum, amount) => sum + amount.amountMinor, 0);
}

/** A category's part of a split, or the categories folded into Other. */
export type CategorySlice =
  | { kind: 'category'; categoryId: string | null; amountMinor: number }
  | { kind: 'other'; count: number; amountMinor: number };

/**
 * Up to `most` parts, biggest first: past that, the top `most - 1` and Other, always last. The hero's
 * rings take 4 (the top three and Other); a bar and the breakdown list take 6 (the top five and Other).
 */
export function foldSlices(amounts: readonly CategoryAmount[], most: number): CategorySlice[] {
  const sorted = [...amounts].sort((a, b) => b.amountMinor - a.amountMinor);
  const kept = sorted.length <= most ? sorted : sorted.slice(0, most - 1);
  const rest = sorted.slice(kept.length);
  const slices: CategorySlice[] = kept.map((amount) => ({ kind: 'category', ...amount }));
  if (rest.length) slices.push({ kind: 'other', count: rest.length, amountMinor: totalOf(rest) });
  return slices;
}

/** "48%", or "<1%" under half a percent. */
export function shareLabel(amountMinor: number, totalMinor: number): string {
  const percent = totalMinor > 0 ? (100 * amountMinor) / totalMinor : 0;
  return percent < 0.5 ? '<1%' : `${Math.round(percent)}%`;
}

export type BucketUnit = 'hours' | 'day' | 'week' | 'month' | 'year';

/** One bar of the Spent by category card. */
export type CategoryBucket = {
  unit: BucketUnit;
  start: DayKey;
  end: DayKey;
  /** Holds today. */
  current: boolean;
  /** Still to come: drawn as a faint stub. */
  future: boolean;
  amounts: CategoryAmount[];
  totalMinor: number;
  /** Under the bar: "Thu", "Today", "5-11", "O", "2025". */
  axis: string;
  /** Under the bar every fourth week on 90 days: "5 Oct". */
  short: string;
  /** In the picked bar's capsule: "Sat", "28 Sep-4 Oct", "Jan 2026". */
  pill: string;
  /** Over the picked bar's breakdown: "Sat 10 Oct", "This week, 12-14 Oct", "September 2025". */
  head: string;
};

/** "10 Oct", "5-11 Oct" or "28 Sep-4 Oct". */
function span(start: DayKey, end: DayKey): string {
  if (start === end) return shortDate(start);
  if (monthOf(start) === monthOf(end)) return `${Number(start.slice(8))}-${shortDate(end)}`;
  return `${shortDate(start)}-${shortDate(end)}`;
}

function bucket(ledger: CategoryLedger, unit: Exclude<BucketUnit, 'hours'>, start: DayKey, end: DayKey): CategoryBucket {
  const { today } = ledger;
  const current = start <= today && today <= end;
  const future = start > today;
  const amounts = future ? [] : amountsBetween(ledger, start, end);
  const labels = (() => {
    switch (unit) {
      case 'day': {
        const name = start === today ? 'Today' : weekdayShort(start);
        const long = `${weekdayShort(start)} ${shortDate(start)}`;
        return { axis: name, short: name, pill: name, head: start === today ? `Today, ${long}` : long };
      }
      case 'week':
        return {
          axis: start === end ? String(Number(start.slice(8))) : `${Number(start.slice(8))}-${Number(end.slice(8))}`,
          short: shortDate(start),
          pill: span(start, end),
          head: current ? `This week, ${span(start, today)}` : `Week of ${shortDate(start)}`,
        };
      case 'month': {
        const month = monthOf(start);
        const year = start.slice(0, 4);
        return {
          axis: monthShort(month).charAt(0),
          short: monthShort(month),
          pill: month.endsWith('-01') ? `${monthShort(month)} ${year}` : monthShort(month),
          head: current ? `${monthName(month)} so far` : `${monthName(month)} ${year}`,
        };
      }
      case 'year': {
        const year = start.slice(0, 4);
        return { axis: year, short: year, pill: year, head: current ? `${year} so far` : year };
      }
    }
  })();
  return { unit, start, end, current, future, amounts, totalMinor: totalOf(amounts), ...labels };
}

/** "3", "am" for 3; 24 is "12", "am". */
function clock(hour: number): [string, string] {
  return [String(hour % 12 || 12), hour % 24 < 12 ? 'am' : 'pm'];
}

/** "6-9 pm", "9 am-12 pm". */
function clockSpan(start: number, end: number): string {
  const [from, fromHalf] = clock(start);
  const [to, toHalf] = clock(end);
  return fromHalf === toHalf ? `${from}-${to} ${toHalf}` : `${from} ${fromHalf}-${to} ${toHalf}`;
}

/** Today in three-hour blocks. A payment dated later today keeps its block, so the bars add up to the day. */
function blocks(ledger: CategoryLedger): CategoryBucket[] {
  const { today, nowBlock } = ledger;
  return ledger.todayBlocks.map((totals, at) => {
    const amounts = biggestFirst(totals);
    const hour = at * BLOCK_HOURS;
    const pill = clockSpan(hour, hour + BLOCK_HOURS);
    const axis = clock(hour).join(' ');
    return {
      unit: 'hours',
      start: today,
      end: today,
      current: at === nowBlock,
      future: at > nowBlock && amounts.length === 0,
      amounts,
      totalMinor: totalOf(amounts),
      axis,
      short: axis,
      pill,
      head: `Today, ${pill}`,
    };
  });
}

/** Calendar weeks, Monday to Sunday, from the one holding `start` to the one holding `end`, clipped to both. */
function weeks(ledger: CategoryLedger, start: DayKey, end: DayKey): CategoryBucket[] {
  const out: CategoryBucket[] = [];
  for (let monday = mondayOf(start); monday <= end; monday = addDays(monday, 7)) {
    const from = monday < start ? start : monday;
    const sunday = addDays(monday, 6);
    out.push(bucket(ledger, 'week', from, sunday > end ? end : sunday));
  }
  return out;
}

function months(ledger: CategoryLedger, start: DayKey, end: DayKey): CategoryBucket[] {
  const out: CategoryBucket[] = [];
  for (let month = monthOf(start); month <= monthOf(end); month = shiftMonth(month, 1)) {
    const first = firstDayOf(month);
    const last = lastDayOf(month);
    out.push(bucket(ledger, 'month', first < start ? start : first, last > end ? end : last));
  }
  return out;
}

/**
 * The card's bars for a period, never more than 13: Today by three-hour block; 7 days by day; 30 days and This month by calendar
 * week; 90 days by 13 weeks; 1 year by month; All time by month under 12 months of history, else by year.
 */
export function categoryBuckets(ledger: CategoryLedger, period: SpendPeriod): CategoryBucket[] {
  const { start, end } = periodDays(ledger, period);
  switch (period) {
    case 'today':
      return blocks(ledger);
    case '7d':
      return Array.from({ length: 7 }, (_, at) => bucket(ledger, 'day', addDays(start, at), addDays(start, at)));
    case '30d':
    case 'month':
    case '90d':
      return weeks(ledger, start, end);
    case '1y':
      return months(ledger, start, end);
    case 'all': {
      if (monthsBetween(monthOf(start), monthOf(end)) < 12) return months(ledger, start, end);
      const out: CategoryBucket[] = [];
      for (let year = Number(start.slice(0, 4)); year <= Number(end.slice(0, 4)); year++) {
        const first = `${year}-01-01`;
        const last = `${year}-12-31`;
        out.push(bucket(ledger, 'year', first < start ? start : first, last > end ? end : last));
      }
      return out;
    }
  }
}

/** The breakdown's head with nothing picked: "Last 7 days", "October so far", "All time". */
export function periodHead(ledger: CategoryLedger, period: SpendPeriod): string {
  switch (period) {
    case 'today':
      return 'Today';
    case '7d':
      return 'Last 7 days';
    case '30d':
      return 'Last 30 days';
    case 'month':
      return `${monthName(monthOf(ledger.today))} so far`;
    case '90d':
      return 'Last 13 weeks';
    case '1y':
      return 'Last 12 months';
    case 'all':
      return 'All time';
  }
}
