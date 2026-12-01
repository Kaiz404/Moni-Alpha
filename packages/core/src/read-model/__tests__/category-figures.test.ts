import { describe, expect, it } from 'vitest';
import type { CurrencyCode, MinorAmount } from '@repo/types';

import { createCalendar, type MonthKey } from '../../calendar';
import { biggestPayment, percentShares, spendPerDay, weekdayAverages } from '../category-figures';
import type { FinanceTransaction } from '../types';

const KL = createCalendar('Asia/Kuala_Lumpur');
const LONDON = createCalendar('Europe/London');
const OCTOBER = '2026-10' as MonthKey;

function payment(id: string, when: string, minor: number): FinanceTransaction {
  return {
    id,
    userId: 'u',
    walletId: 'maybank',
    amountMinor: minor as MinorAmount,
    currency: 'MYR' as CurrencyCode,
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
  };
}

describe('percentShares', () => {
  it('rounds to whole percents that add up to 100', () => {
    expect(percentShares([24070, 7130, 3780])).toEqual([69, 20, 11]);
    expect(percentShares([1, 1, 1])).toEqual([34, 33, 33]);
  });

  it('reads all zero when nothing was spent', () => {
    expect(percentShares([0, 0])).toEqual([0, 0]);
    expect(percentShares([])).toEqual([]);
  });
});

describe('spendPerDay', () => {
  it('spreads an amount over the days, to the cent', () => {
    expect(spendPerDay(34980, 14)).toBe(2499);
    expect(spendPerDay(500, 0)).toBe(0);
  });
});

describe('weekdayAverages', () => {
  it('divides each weekday by how many of it the month has counted', () => {
    // 1 to 14 Oct 2026 holds two of every weekday.
    expect(weekdayAverages([1000, 2000, 0, 300, 0, 9000, 500], OCTOBER, 14)).toEqual([500, 1000, 0, 150, 0, 4500, 250]);
  });

  it('reads nothing for a weekday the month has not reached', () => {
    // 1 Oct 2026 is a Thursday: through the 3rd only Thursday, Friday and Saturday have come.
    expect(weekdayAverages([0, 0, 0, 1200, 800, 600, 0], OCTOBER, 3)).toEqual([0, 0, 0, 1200, 800, 600, 0]);
  });
});

describe('biggestPayment', () => {
  const rows = [
    payment('a', '2026-10-09T10:00:00+08:00', 1890),
    payment('b', '2026-10-10T07:30:00+08:00', 8600),
    payment('c', '2026-10-12T09:00:00+08:00', 8600),
  ];

  it('finds the biggest, the earlier on a tie, on its day in the zone', () => {
    expect(biggestPayment(rows, KL)).toEqual({ amountMinor: 8600, day: '2026-10-10' });
    // 07:30 in Kuala Lumpur is 00:30 in London, the same day; 9 Oct 10:00 is 03:00 there.
    expect(biggestPayment(rows, LONDON)).toEqual({ amountMinor: 8600, day: '2026-10-10' });
    expect(biggestPayment([payment('d', '2026-10-10T03:00:00+08:00', 500)], LONDON)).toEqual({ amountMinor: 500, day: '2026-10-09' });
  });

  it('is null with no payments', () => {
    expect(biggestPayment([], KL)).toBeNull();
  });
});
