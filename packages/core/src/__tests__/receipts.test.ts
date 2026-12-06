import { describe, expect, it } from 'vitest';

import { receiptDetails, receiptMismatch, receiptPath } from '../receipts';

describe('receiptPath', () => {
  it('reads the bucket path from a stored path or a public URL, and has none for a photo not uploaded', () => {
    expect(
      [
        'u-1/p-1.jpg',
        'https://dev.supabase.co/storage/v1/object/public/receipts/u-1/p-2.png',
        'https://cdn.test/photos/u-1/p-3.jpg',
        'file:///data/user/0/receipts/p-4.jpg',
        '  ',
        null,
      ].map(receiptPath),
    ).toEqual(['u-1/p-1.jpg', 'u-1/p-2.png', null, null, null, null]);
  });
});

describe('receiptDetails', () => {
  const stored = {
    totalMinor: 825,
    lines: [{ name: 'Laksa', quantity: null, amountMinor: 750 }],
    subtotalMinor: 750,
    taxMinor: null,
    serviceChargeMinor: 75,
    discountMinor: null,
    linesMatchTotal: true,
  };

  it('reads the receipt a scan stored on the transaction', () => {
    expect(receiptDetails({ metadata: { source: 'camera', receipt: stored } })).toEqual(stored);
  });

  it('has none for a transaction without one, or with one that does not parse', () => {
    expect(
      [
        { metadata: { source: 'manual' } },
        { metadata: null },
        { metadata: { receipt: { ...stored, lines: [{ name: 'Laksa', quantity: null, amountMinor: 7.5 }] } } },
        { metadata: { receipt: { lines: [] } } },
      ].map(receiptDetails),
    ).toEqual([null, null, null, null]);
  });
});

describe('receiptMismatch', () => {
  const receipt = {
    totalMinor: 18640,
    lines: [{ name: 'Set lunch', quantity: 4, amountMinor: 16800 }],
    subtotalMinor: null,
    taxMinor: null,
    serviceChargeMinor: 1840,
    discountMinor: null,
    linesMatchTotal: true,
  };

  it('names both amounts when the receipt says another total than was paid', () => {
    expect(receiptMismatch({ amountMinor: 18000, metadata: { receipt } })).toEqual({ receiptTotalMinor: 18640, paidMinor: 18000 });
  });

  it('has none when they agree, or when there is no receipt', () => {
    expect([
      receiptMismatch({ amountMinor: 18640, metadata: { receipt } }),
      receiptMismatch({ amountMinor: 18000, metadata: { source: 'notification' } }),
    ]).toEqual([null, null]);
  });
});
