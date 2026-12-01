import { describe, expect, it } from 'vitest';
import type { CurrencyCode, MinorAmount } from '@repo/types';

import { createCalendar, type DayKey, type MonthKey } from '../../calendar';
import { categoryBreakdown, categoryPerDay, perDayVersus, type SpendPerDay } from '../category-breakdown';
import type { FinanceTransaction } from '../types';

const KL = createCalendar('Asia/Kuala_Lumpur');
const LONDON = createCalendar('Europe/London');
const MYR = 'MYR' as CurrencyCode;

let nextId = 1;
function spend(when: string, minor: number, over: Partial<FinanceTransaction> = {}): FinanceTransaction {
  return {
    id: `t${nextId++}`,
    userId: 'u',
    walletId: 'maybank',
    amountMinor: minor as MinorAmount,
    currency: MYR,
    type: 'expense',
    analysisExcluded: false,
    debtActivityId: null,
    categoryId: 'food',
    transferToWalletId: null,
    linkedTransactionId: null,
    description: null,
    merchant: null,
    notes: null,
    transactionDate: when,
    locationLatitude: null,
    locationLongitude: null,
    locationName: null,
    placeId: null,
    placeCoordsAt: null,
    autoAdded: false,
    balanceCorrection: false,
    receiptImageUrl: null,
    metadata: {},
    createdAt: when,
    updatedAt: when,
    ...over,
  };
}

const today = '2026-10-14' as DayKey;
const rows = [
  // Before the first spending month nothing counts: July is the first month with any spending.
  spend('2026-07-20T12:00:00+08:00', 3100, { categoryId: 'transport' }),
  spend('2026-08-10T12:00:00+08:00', 9300),
  spend('2026-09-05T12:00:00+08:00', 6000),
  spend('2026-10-02T12:00:00+08:00', 2000),
  spend('2026-10-14T20:00:00+08:00', 800),
  // Tomorrow, another category, another currency, and a transfer don't count.
  spend('2026-10-15T12:00:00+08:00', 5000),
  spend('2026-10-03T12:00:00+08:00', 900, { categoryId: 'transport' }),
  spend('2026-10-03T12:00:00+08:00', 700, { currency: 'USD' as CurrencyCode }),
  spend('2026-10-03T12:00:00+08:00', 400, { type: 'transfer' }),
];

describe('perDayVersus', () => {
  const day = (perDayMinor: number, months: string[]): SpendPerDay => ({
    spentMinor: 0 as MinorAmount,
    days: 1,
    perDayMinor: perDayMinor as MinorAmount,
    months: months as MonthKey[],
  });

  it.each([
    ['over the three months before', 1000, 589, ['2026-07', '2026-08', '2026-09'], 'RM4.11 over Jul to Sep'],
    ['under two months', 300, 500, ['2026-08', '2026-09'], 'RM2.00 under Aug and Sep'],
    ['the same as one month', 200, 200, ['2026-09'], 'Same as Sep'],
  ])('%s', (_name, now, then, months, words) => {
    expect(perDayVersus({ month: day(now, ['2026-10']), before: day(then, months) }, 'MYR')).toBe(words);
  });

  it('says nothing with no months before', () => {
    expect(perDayVersus({ month: day(1000, ['2026-10']), before: null }, 'MYR')).toBeNull();
  });
});

describe('categoryPerDay', () => {
  it('spreads the month so far over its calendar days, today included, and the months before over theirs', () => {
    expect(categoryPerDay(rows, { categoryId: 'food', month: '2026-10', today, currency: MYR, calendar: KL })).toEqual({
      month: { spentMinor: 2800, days: 14, perDayMinor: 200, months: ['2026-10'] },
      before: { spentMinor: 15300, days: 92, perDayMinor: 166, months: ['2026-07', '2026-08', '2026-09'] },
    });
  });

  it('counts every day of a past month and only the counted months before it', () => {
    expect(categoryPerDay(rows, { categoryId: 'food', month: '2026-08', today, currency: MYR, calendar: KL })).toEqual({
      month: { spentMinor: 9300, days: 31, perDayMinor: 300, months: ['2026-08'] },
      before: { spentMinor: 0, days: 31, perDayMinor: 0, months: ['2026-07'] },
    });
  });

  it('has nothing before the first month with spending', () => {
    expect(
      categoryPerDay(rows, { categoryId: 'food', month: '2026-07', today, currency: MYR, calendar: KL }).before,
    ).toBeNull();
  });

  it("places a payment on the user's own day", () => {
    const lateNight = [spend('2026-09-30T16:30:00.000Z', 3000)];
    const options = { categoryId: 'food', month: '2026-10', today, currency: MYR } as const;
    expect(categoryPerDay(lateNight, { ...options, calendar: KL }).month.spentMinor).toBe(3000);
    expect(categoryPerDay(lateNight, { ...options, calendar: LONDON }).month.spentMinor).toBe(0);
  });
});

describe('categoryBreakdown', () => {
  const october = [
    spend('2026-10-12T09:00:00+08:00', 2000, { merchant: 'Grab' }),
    spend('2026-10-12T19:00:00+08:00', 1000, { merchant: 'Grab', walletId: 'tng' }),
    spend('2026-10-13T12:00:00+08:00', 1500, { merchant: 'Shell' }),
    spend('2026-10-18T12:00:00+08:00', 600, { merchant: 'Parking KLCC', walletId: 'tng' }),
    spend('2026-10-18T13:00:00+08:00', 300),
  ];

  it('splits payments by weekday, merchant and wallet, folding the smaller merchants into the rest', () => {
    expect(categoryBreakdown(october, KL, 2)).toEqual({
      weekdays: [3000, 1500, 0, 0, 0, 0, 900],
      daysWithSpending: 3,
      payments: 5,
      perPaymentMinor: 1080,
      merchants: [
        { key: 'Grab', spentMinor: 3000 },
        { key: 'Shell', spentMinor: 1500 },
      ],
      otherMinor: 900,
      wallets: [
        { key: 'maybank', spentMinor: 3800 },
        { key: 'tng', spentMinor: 1600 },
      ],
    });
  });

  it('reads the weekday in the zone it is given', () => {
    const lateSunday = [spend('2026-10-18T16:30:00.000Z', 500)];
    expect(categoryBreakdown(lateSunday, KL, 3).weekdays).toEqual([500, 0, 0, 0, 0, 0, 0]);
    expect(categoryBreakdown(lateSunday, LONDON, 3).weekdays).toEqual([0, 0, 0, 0, 0, 0, 500]);
  });

  it('has no average payment with no payments', () => {
    expect(categoryBreakdown([], KL, 3)).toMatchObject({ payments: 0, perPaymentMinor: null, otherMinor: 0, wallets: [] });
  });
});
