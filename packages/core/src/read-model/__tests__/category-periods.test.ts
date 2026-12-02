import { describe, expect, it } from 'vitest';
import type { CurrencyCode, MinorAmount } from '@repo/types';

import { createCalendar } from '../../calendar';
import { barAt, categoryBarChart } from '../../charts/category-bars';
import {
  amountsBetween,
  categoryBuckets,
  categoryLedger,
  foldSlices,
  periodDays,
  periodHead,
  shareLabel,
  SPEND_PERIODS,
  totalOf,
  type CategoryLedger,
} from '../category-periods';
import type { FinanceTransaction } from '../types';

const currency = 'MYR' as CurrencyCode;
const KL = createCalendar('Asia/Kuala_Lumpur');
const NY = createCalendar('America/New_York');
/** Wed 14 Oct 2026, noon in Kuala Lumpur, as the boards are. */
const now = new Date('2026-10-14T04:00:00Z');

function spend(instant: string, amount: number, categoryId: string | null, extra: Partial<FinanceTransaction> = {}): FinanceTransaction {
  return {
    id: `${instant}-${amount}-${categoryId}`,
    type: 'expense',
    currency,
    amountMinor: amount as MinorAmount,
    transactionDate: instant,
    analysisExcluded: false,
    debtActivityId: null,
    balanceCorrection: false,
    categoryId,
    ...extra,
  } as FinanceTransaction;
}

function ledgerOf(transactions: FinanceTransaction[], calendar = KL, categoryIds = ['food', 'transport', 'shopping', 'groceries', 'subs', 'fun', 'health']): CategoryLedger {
  return categoryLedger({ now, transactions, currency, calendar, categoryIds });
}

describe('categoryLedger', () => {
  it('files spending by local day and category, leaving out income, other currencies and unknown categories', () => {
    const ledger = ledgerOf([
      spend('2026-10-13T17:30:00Z', 1200, 'food'),
      spend('2026-10-14T01:00:00Z', 800, 'food'),
      spend('2026-10-14T02:00:00Z', 500, 'gone'),
      spend('2026-10-14T02:00:00Z', 9000, 'food', { type: 'income' }),
      spend('2026-10-14T02:00:00Z', 700, 'food', { currency: 'USD' as CurrencyCode }),
    ]);
    expect(ledger.firstSpend).toBe('2026-10-14');
    expect(amountsBetween(ledger, '2026-10-14', '2026-10-14')).toEqual([
      { categoryId: 'food', amountMinor: 2000 },
      { categoryId: null, amountMinor: 500 },
    ]);
  });

  it('reads the day in the calendar zone', () => {
    const late = [spend('2026-10-14T02:00:00Z', 1500, 'food')];
    expect(ledgerOf(late, KL).firstSpend).toBe('2026-10-14');
    expect(ledgerOf(late, NY).firstSpend).toBe('2026-10-13');
  });
});

describe('periodDays', () => {
  const ledger = ledgerOf([spend('2026-02-09T04:00:00Z', 100, 'food')]);
  it('covers each period', () => {
    expect(periodDays(ledger, 'today')).toEqual({ start: '2026-10-14', end: '2026-10-14' });
    expect(periodDays(ledger, '7d')).toEqual({ start: '2026-10-08', end: '2026-10-14' });
    expect(periodDays(ledger, '30d')).toEqual({ start: '2026-09-15', end: '2026-10-14' });
    expect(periodDays(ledger, 'month')).toEqual({ start: '2026-10-01', end: '2026-10-31' });
    expect(periodDays(ledger, '90d')).toEqual({ start: '2026-07-20', end: '2026-10-14' });
    expect(periodDays(ledger, '1y')).toEqual({ start: '2025-11-01', end: '2026-10-14' });
    expect(periodDays(ledger, 'all')).toEqual({ start: '2026-02-09', end: '2026-10-14' });
  });
});

describe('foldSlices', () => {
  const amounts = [500, 400, 300, 200, 100].map((amountMinor, at) => ({ categoryId: `c${at}`, amountMinor }));
  it('keeps four or fewer as they are', () => {
    expect(foldSlices(amounts.slice(0, 4), 4).map((slice) => slice.kind)).toEqual(['category', 'category', 'category', 'category']);
  });
  it('folds past four into the top three and Other', () => {
    expect(foldSlices(amounts, 4)).toEqual([
      { kind: 'category', categoryId: 'c0', amountMinor: 500 },
      { kind: 'category', categoryId: 'c1', amountMinor: 400 },
      { kind: 'category', categoryId: 'c2', amountMinor: 300 },
      { kind: 'other', count: 2, amountMinor: 300 },
    ]);
  });
});

describe('shareLabel', () => {
  it('rounds, with <1% under half a percent', () => {
    expect(shareLabel(5820, 12130)).toBe('48%');
    expect(shareLabel(4, 1000)).toBe('<1%');
  });
});

describe('categoryBuckets', () => {
  const ledger = ledgerOf([
    spend('2026-10-10T04:00:00Z', 5820, 'groceries'),
    spend('2026-10-10T05:00:00Z', 2310, 'food'),
    spend('2026-10-01T04:00:00Z', 95000, 'subs'),
    spend('2025-11-03T04:00:00Z', 1000, 'food'),
  ]);
  const view = (period: Parameters<typeof categoryBuckets>[1]) =>
    categoryBuckets(ledger, period).map((bucket) => [bucket.axis, bucket.totalMinor, bucket.current, bucket.future]);

  it('offers the same seven periods to both pickers', () => {
    expect(SPEND_PERIODS.map((period) => period.label)).toEqual(['Today', '7 days', '30 days', 'This month', '90 days', '1 year', 'All time']);
  });

  it('Today by eight three-hour blocks on the local clock, blocks to come quiet', () => {
    const today = ledgerOf([
      spend('2026-10-13T16:00:00Z', 100, 'food'), // midnight in KL
      spend('2026-10-14T00:59:59Z', 200, 'food'), // 8:59 am
      spend('2026-10-14T01:00:00Z', 400, 'transport'), // 9 am
      spend('2026-10-14T11:00:00Z', 800, 'food'), // 7 pm, later today
    ]);
    expect(categoryBuckets(today, 'today').map((bucket) => [bucket.axis, bucket.pill, bucket.totalMinor, bucket.current, bucket.future])).toEqual([
      ['12 am', '12-3 am', 100, false, false],
      ['3 am', '3-6 am', 0, false, false],
      ['6 am', '6-9 am', 200, false, false],
      ['9 am', '9 am-12 pm', 400, false, false],
      ['12 pm', '12-3 pm', 0, true, false],
      ['3 pm', '3-6 pm', 0, false, true],
      ['6 pm', '6-9 pm', 800, false, false],
      ['9 pm', '9 pm-12 am', 0, false, true],
    ]);
    expect(categoryBuckets(today, 'today')[2]!.head).toBe('Today, 6-9 am');
    expect(periodHead(today, 'today')).toBe('Today');
    const chart = categoryBarChart({ buckets: categoryBuckets(today, 'today'), pick: null, currency });
    expect(chart.labels.map((label) => [label.text, label.strong])).toEqual([
      ['12 am', false],
      ['6 am', false],
      ['12 pm', true],
      ['6 pm', false],
    ]);
  });

  it('keeps the clock hours on a day the clocks change', () => {
    const at = new Date('2026-11-01T17:00:00Z'); // noon in New York, clocks went back at 2 am
    const dst = categoryLedger({
      now: at,
      transactions: [spend('2026-11-01T13:30:00Z', 100, 'food'), spend('2026-11-01T14:30:00Z', 200, 'food')], // 8:30 and 9:30 am
      currency,
      calendar: NY,
      categoryIds: ['food'],
    });
    const bars = categoryBuckets(dst, 'today');
    expect([bars[2]!.totalMinor, bars[3]!.totalMinor, bars[4]!.current]).toEqual([100, 200, true]);
  });

  it("every period's bars add up to the hero's total, never over 13 of them", () => {
    const full = ledgerOf(
      Array.from({ length: 430 }, (_, at) => spend(new Date(now.getTime() + 6 * 3_600_000 - at * 20 * 3_600_000).toISOString(), 100 + at, at % 3 ? 'food' : 'fun')),
    );
    for (const { value } of SPEND_PERIODS) {
      const { start, end } = periodDays(full, value);
      const buckets = categoryBuckets(full, value);
      const hero = totalOf(amountsBetween(full, start, end));
      expect(hero, value).toBeGreaterThan(0);
      expect(buckets.reduce((sum, bucket) => sum + bucket.totalMinor, 0), value).toBe(hero);
      expect(buckets.length, value).toBeLessThanOrEqual(13);
    }
  });

  it('7 days by day, today last', () => {
    expect(view('7d')).toEqual([
      ['Thu', 0, false, false],
      ['Fri', 0, false, false],
      ['Sat', 8130, false, false],
      ['Sun', 0, false, false],
      ['Mon', 0, false, false],
      ['Tue', 0, false, false],
      ['Today', 0, true, false],
    ]);
    expect(categoryBuckets(ledger, '7d')[2]!.head).toBe('Sat 10 Oct');
    expect(categoryBuckets(ledger, '7d')[6]!.head).toBe('Today, Wed 14 Oct');
  });

  it('30 days by calendar week, clipped to the period', () => {
    expect(categoryBuckets(ledger, '30d').map((bucket) => [bucket.axis, bucket.pill])).toEqual([
      ['15-20', '15-20 Sep'],
      ['21-27', '21-27 Sep'],
      ['28-4', '28 Sep-4 Oct'],
      ['5-11', '5-11 Oct'],
      ['12-14', '12-14 Oct'],
    ]);
    expect(categoryBuckets(ledger, '30d')[4]!.head).toBe('This week, 12-14 Oct');
    expect(categoryBuckets(ledger, '30d')[3]!.head).toBe('Week of 5 Oct');
  });

  it('This month by week, weeks to come as stubs', () => {
    expect(view('month')).toEqual([
      ['1-4', 95000, false, false],
      ['5-11', 8130, false, false],
      ['12-18', 0, true, false],
      ['19-25', 0, false, true],
      ['26-31', 0, false, true],
    ]);
    expect(periodHead(ledger, 'month')).toBe('October so far');
  });

  it('90 days as 13 weeks and 1 year as 12 months', () => {
    expect(categoryBuckets(ledger, '90d')).toHaveLength(13);
    const year = categoryBuckets(ledger, '1y');
    expect(year.map((bucket) => bucket.axis).join('')).toBe('NDJFMAMJJASO');
    expect(year.map((bucket) => bucket.pill).slice(1, 3)).toEqual(['Dec', 'Jan 2026']);
    expect(year[11]!.head).toBe('October so far');
    expect(year[0]!.head).toBe('November 2025');
  });

  it('All time by month under 12 months of history, else by year', () => {
    expect(categoryBuckets(ledger, 'all').map((bucket) => bucket.axis)).toHaveLength(12);
    const old = ledgerOf([spend('2022-05-16T04:00:00Z', 100, 'food')]);
    expect(categoryBuckets(old, 'all').map((bucket) => [bucket.axis, bucket.head])).toEqual([
      ['2022', '2022'],
      ['2023', '2023'],
      ['2024', '2024'],
      ['2025', '2025'],
      ['2026', '2026 so far'],
    ]);
  });
});

describe('categoryBarChart', () => {
  it('stacks every bar in the period order, biggest at the bottom, on a nice gridline', () => {
    const ledger = ledgerOf([
      spend('2026-10-12T04:00:00Z', 3000, 'food'),
      spend('2026-10-12T04:00:00Z', 1000, 'transport'),
      spend('2026-10-13T04:00:00Z', 500, 'food'),
      spend('2026-10-13T04:00:00Z', 2600, 'transport'),
    ]);
    const chart = categoryBarChart({ buckets: categoryBuckets(ledger, '7d'), pick: null, currency });
    expect(chart.gridlines.map((line) => line.label)).toEqual(['RM0', 'RM20']);
    const order = (at: number) => chart.bars[at]!.segments.map((segment) => (segment.slice.kind === 'category' ? segment.slice.categoryId : 'other'));
    expect(order(4)).toEqual(['transport', 'food']);
    expect(order(5)).toEqual(['transport', 'food']);
    expect(chart.bars[0]!.stub).toBe(true);
    expect(chart.labels.find((label) => label.strong)?.text).toBe('Today');
  });

  it('breaks a bar over 3 times the next and labels it', () => {
    const ledger = ledgerOf([spend('2026-10-12T04:00:00Z', 239900, 'shopping'), spend('2026-10-13T04:00:00Z', 4000, 'food')]);
    const chart = categoryBarChart({ buckets: categoryBuckets(ledger, '7d'), pick: null, currency });
    expect(chart.bars[4]!.broken?.label).toBe('RM2,399');
    expect(chart.bars[4]!.top).toBe(24);
    expect(chart.bars[5]!.broken).toBeNull();
    expect(chart.gridlines.map((line) => line.label)).toEqual(['RM0', 'RM50']);
  });

  it('puts the picked bar in a capsule and hides labels it would touch', () => {
    const ledger = ledgerOf([spend('2026-10-10T04:00:00Z', 8130, 'food')]);
    const chart = categoryBarChart({ buckets: categoryBuckets(ledger, '30d'), pick: 2, currency });
    expect(chart.pill?.text).toBe('28 Sep-4 Oct');
    expect(chart.labels.map((label) => label.text)).not.toContain('28-4');
    expect(chart.labels.some((label) => label.strong)).toBe(false);
    expect(barAt(chart, chart.bars[3]!.slotX + 1)).toBe(3);
    expect(barAt(chart, 0)).toBeNull();
  });

  it('labels every fourth of 13 weeks, ending on the current one', () => {
    const chart = categoryBarChart({ buckets: categoryBuckets(ledgerOf([]), '90d'), pick: null, currency });
    expect(chart.labels.map((label) => label.text)).toEqual(['20 Jul', '17 Aug', '14 Sep', '12 Oct']);
  });
});
