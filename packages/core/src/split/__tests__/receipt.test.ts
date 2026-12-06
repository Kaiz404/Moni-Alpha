import type { ReceiptDetails } from '@repo/types';
import { describe, expect, it } from 'vitest';

import { planSplit } from '../plan';
import { itemsFromReceipt } from '../receipt';

const kopitiam = {
  totalMinor: 2122,
  lines: [
    { name: 'Kaya Toast Set', quantity: 1, amountMinor: 580 },
    { name: 'Laksa', quantity: null, amountMinor: 750 },
    { name: 'Teh Peng', quantity: 2, amountMinor: 440 },
  ],
  subtotalMinor: 1770,
  taxMinor: 175,
  serviceChargeMinor: 177,
  discountMinor: null,
  linesMatchTotal: true,
} as ReceiptDetails;

describe('itemsFromReceipt', () => {
  it('lists each line as an item and makes the rest of the bill the extras', () => {
    expect(itemsFromReceipt(kopitiam, 2122)).toEqual({
      items: [
        { label: 'Kaya Toast Set', amountMinor: 580 },
        { label: 'Laksa', amountMinor: 750 },
        { label: 'Teh Peng', amountMinor: 440 },
      ],
      extrasMinor: 352,
    });
  });

  it('takes a discount as negative extras', () => {
    expect(itemsFromReceipt({ ...kopitiam, taxMinor: null, serviceChargeMinor: null, discountMinor: 200 } as ReceiptDetails, 1570).extrasMinor).toBe(-200);
  });

  it('adds up to the bill even when the lines missed it, so the split is never refused', () => {
    const { items, extrasMinor } = itemsFromReceipt({ ...kopitiam, linesMatchTotal: false }, 5000);
    expect(extrasMinor).toBe(3230);
    const plan = planSplit(
      {
        currency: 'MYR',
        people: [{ key: 'me', name: 'Me' }, { key: 'aina', name: 'Aina' }],
        sources: [
          {
            transactionId: '00000000-0000-4000-8000-000000000001',
            method: 'items',
            items: items.map((item, i) => ({ ...item, people: i === 1 ? ['aina'] : ['me'] })),
            extrasMinor,
          },
        ],
      },
      { '00000000-0000-4000-8000-000000000001': 5000 },
    );
    expect(plan).toEqual({
      perSource: [{ transactionId: '00000000-0000-4000-8000-000000000001', totalMinor: 5000, shares: { me: 2882, aina: 2118 } }],
      totals: { me: 2882, aina: 2118 },
      myShareMinor: 2882,
    });
  });

  it('has no items and the whole bill as extras for a receipt with no lines', () => {
    expect(itemsFromReceipt({ ...kopitiam, lines: [] }, 2122)).toEqual({ items: [], extrasMinor: 2122 });
  });
});
