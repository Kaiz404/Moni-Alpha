import type { MinorAmount } from '@repo/types';
import { describe, expect, it } from 'vitest';

import { createCalendar, daysBetween } from '../calendar';
import type { ChartRange } from '../chart-range';
import {
  amountDraft,
  amountPlaceholder,
  chartTicks,
  clockTime,
  clockWords,
  currencyDecimals,
  fitTypedAmount,
  parseTypedAmount,
  typedDecimal,
  dateLabel,
  dayHeading,
  dayLabel,
  daysAgo,
  dueWhen,
  dueWords,
  formatMoney,
  formatSignedMoney,
  headerDate,
  monthName,
  monthShort,
} from '../glossary';

const rm = (ringgit: number) => Math.round(ringgit * 100) as MinorAmount;

describe('amount fields', () => {
  it('types yen, won, dong and pesos with no decimals and ringgit with two', () => {
    expect(['JPY', 'KRW', 'VND', 'clp', 'MYR', 'usd', 'KWD', 'IDR', 'HUF'].map(currencyDecimals)).toEqual([0, 0, 0, 0, 2, 2, 2, 2, 2]);
  });

  it('shows a placeholder with the currency’s decimals', () => {
    expect(amountPlaceholder('JPY')).toBe('0');
    expect(amountPlaceholder('MYR')).toBe('0.00');
  });

  it('keeps the point but drops what is typed after it in yen only, so 1234567.89 never reads 12,345,679', () => {
    let typed = '';
    for (const key of '1234567.89') typed = fitTypedAmount(typed + key, 'JPY');
    expect(typed).toBe('1234567.');
    expect(fitTypedAmount('1,234.', 'KRW')).toBe('1,234.');
    expect(fitTypedAmount('1234.5', 'MYR')).toBe('1234.5');
  });

  it('reads a decimal comma, and a comma before three digits as grouping', () => {
    expect(typedDecimal('99,5')).toBe('99.5');
    expect(typedDecimal('99,50')).toBe('99.50');
    expect(typedDecimal('1,234')).toBe('1234');
    expect(typedDecimal('1,234.50')).toBe('1234.50');
    expect(typedDecimal('1.234,50')).toBe('1234.50');
    expect(typedDecimal('−12.')).toBe('-12');
    expect(typedDecimal('.5')).toBe('0.5');
    expect(typedDecimal('99,')).toBe('99');
    expect(typedDecimal('99,', { partial: true })).toBe('99.');
    expect(typedDecimal('')).toBe('');
    expect(typedDecimal('1.2.3')).toBe('1.2.3');
  });

  it('reads typed text as minor units, refusing more decimals than the currency has', () => {
    expect(['60', '1,116.20', '99,5', '.5', '12.', '', 'abc', '12.345', '0', '−15.50'].map((text) => parseTypedAmount(text, 'MYR'))).toEqual([
      6000, 111620, 9950, 50, 1200, null, null, null, null, null,
    ]);
    expect(['1,280', '1234.', '12.50', '1,5'].map((text) => parseTypedAmount(text, 'JPY'))).toEqual([128000, 123400, null, null]);
    expect(parseTypedAmount('−15.50', 'MYR', { signed: true })).toBe(-1550);
    expect(parseTypedAmount('0', 'MYR', { allowZero: true })).toBe(0);
    expect([parseTypedAmount('99999', 'MYR', { max: 10_000_000 }), parseTypedAmount('100000', 'MYR', { max: 10_000_000 })]).toEqual([9999900, null]);
  });

  it('writes a stored amount as the field’s text', () => {
    expect(amountDraft(rm(1234), 'JPY')).toBe('1234');
    expect(amountDraft(rm(-56), 'JPY')).toBe('-56');
    expect(amountDraft(rm(1234.5), 'MYR')).toBe('1234.50');
  });

  it('rounds stray yen cents the way formatMoney shows them', () => {
    expect(amountDraft(rm(333.67), 'JPY')).toBe('334');
    expect(formatMoney(rm(333.67), 'JPY')).toBe('¥334');
    expect(amountDraft(rm(-55.5), 'JPY')).toBe('-56');
    expect(amountDraft(rm(-0.4), 'JPY')).toBe('0');
  });
});

describe('formatMoney', () => {
  it('writes ringgit with no space, commas, and two decimals', () => {
    expect(formatMoney(rm(1116.2), 'MYR')).toBe('RM1,116.20');
  });

  it('rounds forward-looking amounts down to whole ringgit', () => {
    expect(formatMoney(rm(100.99), 'MYR', { whole: true })).toBe('RM100');
  });

  it('marks negatives with U+2212', () => {
    expect(formatMoney(rm(-45.9), 'MYR')).toBe('−RM45.90');
  });

  it('drops the sign when the amount rounds to zero', () => {
    expect(formatMoney(-40, 'JPY')).toBe('¥0');
    expect(formatMoney(-0.4, 'MYR')).toBe('RM0.00');
    expect(formatMoney(rm(-0.5), 'MYR', { whole: true })).toBe('RM0');
  });

  it('names the country of a dollar and keeps every other currency in its own symbol', () => {
    expect(formatMoney(rm(120), 'USD')).toBe('US$120.00');
    expect(formatMoney(rm(-120), 'AUD')).toBe('−A$120.00');
    expect(formatMoney(rm(50), 'SGD')).toBe('S$50.00');
    expect(formatMoney(rm(1200), 'HKD')).toBe('HK$1,200.00');
    expect(formatMoney(rm(80), 'EUR')).toBe('€80.00');
    expect(formatMoney(rm(80), 'IDR')).toBe('Rp80.00');
    expect(formatMoney(rm(1234567.5), 'TRY')).toBe('₺1,234,567.50');
    expect(formatMoney(rm(99), 'RUB')).toBe('₽99.00');
  });

  it('puts a space after a code that stands in for a symbol', () => {
    expect(formatMoney(rm(1234), 'CHF')).toBe('CHF 1,234.00');
    expect(formatMoney(rm(-50), 'SEK')).toBe('−SEK 50.00');
    expect(formatMoney(rm(5), 'XYZ')).toBe('XYZ 5.00');
  });

  it('writes yen, won and dong with no decimals', () => {
    expect(formatMoney(rm(1234), 'JPY')).toBe('¥1,234');
    expect(formatMoney(rm(-1234), 'JPY')).toBe('−¥1,234');
    expect(formatMoney(rm(50000), 'KRW')).toBe('₩50,000');
    expect(formatMoney(rm(25000), 'VND')).toBe('₫25,000');
    expect(formatSignedMoney('expense', rm(980), 'JPY')).toBe('−¥980');
  });

  it('keeps ringgit cents as before', () => {
    expect(formatMoney(rm(1234.5), 'MYR')).toBe('RM1,234.50');
  });
});

describe('formatSignedMoney', () => {
  it('signs expenses with U+2212 and income with a plus, and leaves transfers unsigned', () => {
    expect(formatSignedMoney('expense', rm(45.9), 'MYR')).toBe('−RM45.90');
    expect(formatSignedMoney('income', rm(4200), 'MYR')).toBe('+RM4,200.00');
    expect(formatSignedMoney('transfer', rm(100), 'MYR')).toBe('RM100.00');
  });
});

describe('day words', () => {
  const today = '2026-10-14';

  it('names the last two days', () => {
    expect(dayLabel('2026-10-14', today)).toBe('Today');
    expect(dayLabel('2026-10-13', today)).toBe('Yesterday');
  });

  it('writes older days day first, with the year only outside this one', () => {
    expect(dayLabel('2026-10-12', today)).toBe('Mon 12 Oct');
    expect(dayLabel('2026-09-30', today)).toBe('Wed 30 Sep');
    expect(dayLabel('2025-10-14', today)).toBe('Tue 14 Oct 2025');
  });

  it('heads a day group with the relative day and the date', () => {
    expect(dayHeading('2026-10-14', today)).toBe('Today, Wed 14 Oct');
    expect(dayHeading('2026-10-12', today)).toBe('Mon 12 Oct');
  });

  it('labels one instant by the day each zone is on', () => {
    const at = '2026-10-13T17:30:00.000Z';
    const label = (zone: string) => {
      const calendar = createCalendar(zone);
      return dayLabel(calendar.dayKey(at), calendar.dayKey('2026-10-14T06:00:00.000Z'));
    };
    expect(label('Asia/Kuala_Lumpur')).toBe('Today');
    expect(label('America/New_York')).toBe('Yesterday');
  });
});

describe('daysAgo', () => {
  const today = '2026-10-14';

  it('says nothing for today, yesterday or a day to come, which the date already says', () => {
    expect(daysAgo('2026-10-14', today)).toBeNull();
    expect(daysAgo('2026-10-13', today)).toBeNull();
    expect(daysAgo('2026-10-15', today)).toBeNull();
  });

  it('counts days, then weeks, months and years', () => {
    expect(daysAgo('2026-10-12', today)).toBe('2 days ago');
    expect(daysAgo('2026-10-08', today)).toBe('6 days ago');
    expect(daysAgo('2026-10-07', today)).toBe('1 week ago');
    expect(daysAgo('2026-09-16', today)).toBe('4 weeks ago');
    expect(daysAgo('2026-09-14', today)).toBe('1 month ago');
    expect(daysAgo('2026-04-14', today)).toBe('6 months ago');
    expect(daysAgo('2025-10-14', today)).toBe('1 year ago');
    expect(daysAgo('2023-10-01', today)).toBe('3 years ago');
  });

  it('counts the days each zone is on for one instant', () => {
    const at = '2026-10-12T20:00:00.000Z';
    const now = '2026-10-14T06:00:00.000Z';
    const ago = (zone: string) => {
      const calendar = createCalendar(zone);
      return daysAgo(calendar.dayKey(at), calendar.dayKey(now));
    };
    expect(ago('Asia/Kuala_Lumpur')).toBeNull();
    expect(ago('America/New_York')).toBe('2 days ago');
  });
});

describe('due phrases', () => {
  it('says when a bill is due', () => {
    expect(dueWhen('2026-10-12', '2026-10-14')).toBe('today');
    expect(dueWhen('2026-10-14', '2026-10-14')).toBe('today');
    expect(dueWhen('2026-10-15', '2026-10-14')).toBe('tomorrow');
    expect(dueWhen('2026-10-16', '2026-10-14')).toBe('on Fri 16 Oct');
    expect(dueWhen('2027-01-02', '2026-10-14')).toBe('on Sat 2 Jan 2027');
  });

  it('counts down to a debt and then counts the days late', () => {
    expect([6, 1, 0, -1, -3].map(dueWords)).toEqual([
      'In 6 days',
      'Tomorrow',
      'Today',
      '1 day late',
      '3 days late',
    ]);
  });
});

describe('months', () => {
  it('names a month in full and short', () => {
    expect([monthName('2026-09'), monthShort('2026-09'), monthName('2026-01')]).toEqual([
      'September',
      'Sep',
      'January',
    ]);
  });

  it('dates across the year with the year', () => {
    expect(dateLabel('2025-12-31', '2026-01-01')).toBe('Wed 31 Dec 2025');
  });
});

/** Labels for `first` to `last`, on an index that starts a while before. */
function labels(range: ChartRange, first: string, last: string): string[] {
  const firstDay = '2023-01-01';
  return chartTicks({
    range,
    firstDay,
    first: daysBetween(firstDay, first),
    last: daysBetween(firstDay, last),
  }).map((tick) => tick.label);
}

describe('chartTicks', () => {
  it('7D marks every day by weekday', () => {
    expect(labels('7d', '2026-11-06', '2026-11-12')).toEqual([
      'Fri',
      'Sat',
      'Sun',
      'Mon',
      'Tue',
      'Wed',
      'Thu',
    ]);
  });

  it('30D marks every Monday with its date', () => {
    expect(labels('30d', '2026-10-14', '2026-11-12')).toEqual([
      '19 Oct',
      '26 Oct',
      '2 Nov',
      '9 Nov',
    ]);
  });

  it('1M marks the 1st, 8th, 15th, 22nd and 29th, naming the month only on the 1st', () => {
    expect(labels('1m', '2026-11-01', '2026-11-30')).toEqual(['1 Nov', '8', '15', '22', '29']);
  });

  it('90D marks each month', () => {
    expect(labels('90d', '2026-08-15', '2026-11-12')).toEqual(['Sep', 'Oct', 'Nov']);
  });

  it('1Y marks each quarter, with the year on January', () => {
    expect(labels('1y', '2025-11-12', '2026-11-12')).toEqual(['Jan 2026', 'Apr', 'Jul', 'Oct']);
  });

  it('All marks each new year, or each quarter when the data spans under 13 months', () => {
    expect(labels('all', '2023-06-15', '2026-11-12')).toEqual(['2024', '2025', '2026']);
    expect(labels('all', '2026-03-10', '2026-11-12')).toEqual(['Apr', 'Jul', 'Oct']);
  });

  it('anchors each tick to its day in the index', () => {
    const ticks = chartTicks({ range: '90d', firstDay: '2026-08-30', first: 0, last: 40 });
    expect(ticks).toEqual([
      { day: 2, label: 'Sep' },
      { day: 32, label: 'Oct' },
    ]);
  });
});

describe('headerDate', () => {
  it('writes the weekday in full and the month short, on the day of the calendar zone', () => {
    const at = new Date('2026-10-13T20:00:00Z');
    expect(headerDate(at, { zone: 'Asia/Kuala_Lumpur' })).toBe('Wednesday, 14 Oct');
    expect(headerDate(at, { zone: 'UTC' })).toBe('Tuesday, 13 Oct');
  });
});

describe('clock times', () => {
  const at = '2026-12-12T00:05:00Z';
  it('reads one instant on each calendar', () => {
    expect(clockTime(at, createCalendar('UTC'))).toBe('12:05 am');
    expect(clockTime(at, createCalendar('Asia/Kuala_Lumpur'))).toBe('8:05 am');
    expect(clockTime('', createCalendar('UTC'))).toBe('');
    expect(clockTime('2026-12-12T04:00:00Z', createCalendar('Asia/Kuala_Lumpur'))).toBe('12:00 pm');
    expect(clockTime(new Date('2026-12-12T14:30:00Z'), createCalendar('UTC'))).toBe('2:30 pm');
  });
  it('words a stored hour and minute', () => {
    expect(clockWords(21, 0)).toBe('9:00 pm');
    expect(clockWords(0, 0)).toBe('12:00 am');
    expect(clockWords(12, 41)).toBe('12:41 pm');
  });
});
