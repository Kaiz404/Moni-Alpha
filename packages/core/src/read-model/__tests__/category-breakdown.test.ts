import { describe, expect, it } from 'vitest';
import type { CurrencyCode, MinorAmount } from '@repo/types';

import { createCalendar } from '../../calendar';
import { categoryBreakdown } from '../category-breakdown';
import type { FinanceTransaction } from '../types';

const KL = createCalendar('Asia/Kuala_Lumpur');
const LONDON = createCalendar('Europe/London');
const MYR = 'MYR' as CurrencyCode;

let nextId = 1;
function spend(when: string, minor: number, over: Partial<FinanceTransaction> = {}): FinanceTransaction {
  return {
    id: `t${nextId++}`,
    splitId: null,
    myShareMinor: null,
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

describe('categoryBreakdown', () => {
  const october = [
    spend('2026-10-12T09:00:00+08:00', 2000, { merchant: 'Grab' }),
    spend('2026-10-12T19:00:00+08:00', 1000, { merchant: 'Grab', walletId: 'tng' }),
    spend('2026-10-13T12:00:00+08:00', 1500, { merchant: 'Shell' }),
    spend('2026-10-18T12:00:00+08:00', 600, { merchant: 'Parking KLCC', walletId: 'tng' }),
    spend('2026-10-18T13:00:00+08:00', 300),
  ];

  it('splits payments by merchant and wallet, folding the smaller merchants into the rest', () => {
    expect(categoryBreakdown(october, KL, 2)).toEqual({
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

  it('counts the days with spending in the zone it is given', () => {
    const overKlMidnight = [spend('2026-10-18T15:30:00.000Z', 500), spend('2026-10-18T16:30:00.000Z', 500)];
    expect(categoryBreakdown(overKlMidnight, KL, 3).daysWithSpending).toBe(2);
    expect(categoryBreakdown(overKlMidnight, LONDON, 3).daysWithSpending).toBe(1);
  });

  it('has no average payment with no payments', () => {
    expect(categoryBreakdown([], KL, 3)).toMatchObject({ payments: 0, perPaymentMinor: null, otherMinor: 0, wallets: [] });
  });
});
