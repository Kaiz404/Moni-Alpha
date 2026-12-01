import type { CurrencyCode, MinorAmount } from '@repo/types';
import { describe, expect, it } from 'vitest';

import { createCalendar } from '../../calendar';
import { spendBucketName, spendBuckets, spendIndex, spendRangeStart } from '../../read-model/spend-history';
import type { FinanceTransaction } from '../../read-model/types';
import { rangeDailyChart, rangePaceChart, spentTitle } from '../spend-range-chart';

const currency = 'MYR' as CurrencyCode;
const box = { width: 406, height: 106, axis: 44, top: 6, bottom: 0 };

function row(at: string, amount: number): FinanceTransaction {
  return {
    id: `${at}-${amount}`,
    type: 'expense',
    currency,
    amountMinor: amount as MinorAmount,
    transactionDate: at,
    analysisExcluded: false,
    debtActivityId: null,
  } as FinanceTransaction;
}

for (const zone of ['Asia/Kuala_Lumpur', 'America/New_York']) {
  describe(`spend over a range, in ${zone}`, () => {
    const calendar = createCalendar(zone);
    // Noon UTC is the same day in both zones.
    const now = new Date('2026-10-14T12:00:00.000Z');
    const index = spendIndex({
      now,
      calendar,
      currency,
      transactions: [
        row('2026-10-08T12:00:00.000Z', 2000),
        row('2026-10-10T12:00:00.000Z', 5000),
        row('2026-10-14T12:00:00.000Z', 1000),
        row('2026-06-02T12:00:00.000Z', 40000),
      ],
    });

    it('starts 7D six days before today and All at the first spend', () => {
      expect(spendRangeStart(index, '2026-10-14', '7d')).toBe(index.days - 7);
      expect(spendRangeStart(index, '2026-10-14', 'all')).toBe(index.firstSpend);
    });

    it('runs Pace from zero at the range start to what was spent since, ending on Today', () => {
      const chart = rangePaceChart({ index, range: '7d', currency, box });
      expect(chart.line[0]).toEqual({ x: 50, y: 106 });
      expect(chart.days.map((day) => day.value)).toEqual([
        'RM20.00',
        'RM20.00',
        'RM70.00',
        'RM70.00',
        'RM70.00',
        'RM70.00',
        'RM80.00',
      ]);
      expect(chart.days[0]!.date).toBe('Thu 8 Oct');
      expect(chart.labels.map((label) => label.text)).toEqual(['RM100', 'RM50', 'RM0']);
      expect(chart.budget).toBeNull();
      expect(chart.evenPace).toBeNull();
      expect(chart.ticks.at(-1)).toEqual({ x: 400, text: 'Today', today: true });
      expect(chart.ticks.map((tick) => tick.text)).toEqual(['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Today']);
    });

    it('draws 7D Daily as one bar a day with today banded', () => {
      const chart = rangeDailyChart({ index, range: '7d', currency, box });
      expect(chart.days.map((day) => [day.date, day.value])).toEqual([
        ['Thu 8 Oct', 'RM20.00'],
        ['Fri 9 Oct', 'RM0.00'],
        ['Sat 10 Oct', 'RM50.00'],
        ['Sun 11 Oct', 'RM0.00'],
        ['Mon 12 Oct', 'RM0.00'],
        ['Tue 13 Oct', 'RM0.00'],
        ['Wed 14 Oct', 'RM10.00'],
      ]);
      expect(chart.bars).toHaveLength(7);
      expect(chart.bars[1]!.top).toBe(106);
      expect(chart.today).toEqual({ x: 350, width: 50 });
      expect(chart.labels.map((label) => label.text)).toEqual(['RM50', 'RM0']);
    });

    it('draws 1Y Daily as a bar a month, named by month', () => {
      const chart = rangeDailyChart({ index, range: '1y', currency, box });
      expect(chart.days).toHaveLength(13);
      expect(chart.days.filter((day) => day.value !== 'RM0.00').map((day) => [day.date, day.value])).toEqual([
        ['Jun 2026', 'RM400.00'],
        ['Oct 2026', 'RM80.00'],
      ]);
      expect(chart.today).toBeNull();
      expect(chart.ticks.at(-1)!.text).toBe('Today');
    });

    it('runs All from the first spend', () => {
      const chart = rangePaceChart({ index, range: 'all', currency, box });
      expect(chart.days[0]).toMatchObject({ date: 'Tue 2 Jun', value: 'RM400.00' });
      expect(chart.days.at(-1)!.value).toBe('RM480.00');
      expect(chart.labels[0]!.text).toBe('RM500');
    });

    it('names a week bar by its first and last day', () => {
      const buckets = spendBuckets(index, spendRangeStart(index, '2026-10-14', '90d'));
      expect(buckets.unit).toBe('week');
      expect(spendBucketName(index, buckets, buckets.values.length - 1)).toBe('9 Oct to 14 Oct');
    });
  });
}

describe('spend over a range with nothing spent', () => {
  it('draws along the base with only RM0 on the axis', () => {
    const now = new Date('2026-10-14T12:00:00.000Z');
    const index = spendIndex({ now, calendar: createCalendar('UTC'), currency, transactions: [] });
    const pace = rangePaceChart({ index, range: 'all', currency, box });
    expect(pace.days).toEqual([{ day: 1, x: 400, y: 106, date: 'Wed 14 Oct', value: 'RM0.00' }]);
    expect(pace.labels.map((label) => label.text)).toEqual(['RM0']);
    const daily = rangeDailyChart({ index, range: '30d', currency, box });
    expect(daily.bars).toHaveLength(30);
    expect(daily.labels.map((label) => label.text)).toEqual(['RM0']);
  });
});

describe('spentTitle', () => {
  it('names the month on 1M and the span on the rest', () => {
    expect(spentTitle('1m', '2026-10')).toBe('Spent in October');
    expect(spentTitle('7d', '2026-10')).toBe('Spent in the last 7 days');
    expect(spentTitle('1y', '2026-10')).toBe('Spent in the last year');
    expect(spentTitle('all', '2026-10')).toBe('Spent, all time');
  });
});
