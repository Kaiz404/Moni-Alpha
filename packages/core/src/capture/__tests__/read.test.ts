import type { CurrencyCode, ExtractedTransaction, MinorAmount } from '@repo/types';
import { describe, expect, it } from 'vitest';

import type { FinanceTransaction, FinanceWallet } from '../../read-model/types';
import { draftFromExtraction, type ReadContext } from '../read';

const capturedAt = new Date(2026, 9, 14, 14, 5);

const wallet = (id: string, name: string): FinanceWallet => ({
  id,
  userId: 'kai',
  name,
  type: 'cash',
  currency: 'MYR' as CurrencyCode,
  initialBalanceMinor: 0 as MinorAmount,
  color: null,
  icon: null,
  cardStyleId: null,
  isActive: true,
  displayOrder: 0,
  balanceConfirmedAt: null,
  notificationPackage: null,
  notificationAppLabel: null,
  notificationAccountHint: null,
  updatedAt: '2026-10-01T00:00:00.000Z',
});

const visit = (walletId: string, day: number): FinanceTransaction => ({
  id: `kopitiam-${day}`,
  splitId: null,
  myShareMinor: null,
  userId: 'kai',
  walletId,
  amountMinor: 1050 as MinorAmount,
  currency: 'MYR' as CurrencyCode,
  type: 'expense',
  analysisExcluded: false,
  debtActivityId: null,
  categoryId: 'food',
  transferToWalletId: null,
  linkedTransactionId: null,
  description: null,
  merchant: 'Kopitiam',
  notes: null,
  transactionDate: new Date(2026, 9, day, 9).toISOString(),
  locationLatitude: null,
  locationLongitude: null,
  locationName: null,
  placeId: null,
  placeCoordsAt: null,
  autoAdded: false,
  balanceCorrection: false,
  receiptImageUrl: null,
  metadata: {},
  createdAt: new Date(2026, 9, day, 9).toISOString(),
  updatedAt: new Date(2026, 9, day, 9).toISOString(),
});

const context: ReadContext = {
  wallets: [wallet('cash', 'Cash'), wallet('maybank', 'Maybank')],
  categories: [
    { id: 'food', name: 'Food & Dining', type: 'expense', isActive: true },
  ],
  history: [visit('cash', 13), visit('cash', 12), visit('maybank', 10)],
  defaultWalletId: 'maybank',
};

const heard: ExtractedTransaction = {
  amount: 9.8,
  type: 'expense',
  currency: 'MYR',
  merchant: 'Kopitiam',
  description: 'kopi and kaya toast',
  walletHint: null,
  categoryHint: null,
  walletId: null,
  transferToWalletHint: null,
  transferToWalletId: null,
  confidence: 0.9,
  reasoning: 'Heard an amount and a shop.',
  occurredAt: null,
};

describe('the receipt item count', () => {
  const read = (body: string) => {
    const result = draftFromExtraction(
      JSON.parse(
        `{"status":"ok","extraction":{"amount":9.8,"type":"expense","merchant":"Kopitiam","reasoning":"Read a total."${body}}}`,
      ),
      context,
      capturedAt,
    );
    if (result.status !== 'ok') throw new Error(`read ${result.status}`);
    return result.draft;
  };

  it('carries a whole number from 1 to 200 and names it in the evidence', () => {
    expect(read(',"itemCount":6').itemCount).toBe(6);
    expect(read(',"itemCount":1').itemCount).toBe(1);
    expect(read(',"itemCount":200').itemCount).toBe(200);
    expect(read(',"itemCount":6').evidence).toBe(
      "Moni read 6 items and a total of RM9.80. You didn't say a wallet. Cash paid your last 2 Kopitiam visits.",
    );
    expect(read(',"itemCount":1').evidence).toBe(
      "Moni read 1 item and a total of RM9.80. You didn't say a wallet. Cash paid your last 2 Kopitiam visits.",
    );
  });

  it.each([
    ['an older backend that leaves it out', ''],
    ['null', ',"itemCount":null'],
    ['zero', ',"itemCount":0'],
    ['a negative', ',"itemCount":-2'],
    ['a fraction', ',"itemCount":6.5'],
    ['past the bound', ',"itemCount":201'],
    ['digits in a string', ',"itemCount":"6"'],
    ['words', ',"itemCount":"six"'],
    ['an array', ',"itemCount":[6]'],
  ])('yields no count from %s and still reads the receipt', (_name, body) => {
    expect(read(body)).toMatchObject({
      amountMinor: 980,
      merchant: 'Kopitiam',
      itemCount: null,
      evidence:
        "You didn't say a wallet. Cash paid your last 2 Kopitiam visits.",
    });
  });
});

describe('draft from extraction', () => {
  it('fills the wallet and category from the last visits to the shop', () => {
    expect(
      draftFromExtraction(
        { status: 'ok', extraction: heard },
        context,
        capturedAt,
      ),
    ).toEqual({
      status: 'ok',
      draft: {
        kind: 'expense',
        merchant: 'Kopitiam',
        amountMinor: 980,
        categoryId: 'food',
        walletId: 'cash',
        transactionDate: capturedAt.toISOString(),
        evidence:
          "You didn't say a wallet. Cash paid your last 2 Kopitiam visits.",
        itemCount: null,
      },
    });
  });

  it('keeps a wallet the words named, with the reader as evidence', () => {
    const result = draftFromExtraction(
      { status: 'ok', extraction: { ...heard, walletId: 'maybank' } },
      context,
      capturedAt,
    );

    expect(result.status === 'ok' && result.draft.walletId).toBe('maybank');
    expect(result.status === 'ok' && result.draft.evidence).toBe(
      'Heard an amount and a shop.',
    );
  });

  it('fails with no total, and passes an unavailable reader through', () => {
    expect(
      draftFromExtraction(
        { status: 'ok', extraction: { ...heard, amount: 0 } },
        context,
        capturedAt,
      ),
    ).toEqual({
      status: 'unreadable',
      reason: "Moni couldn't find a total",
    });
    expect(
      draftFromExtraction(
        { status: 'unavailable', reason: 'offline' },
        context,
        capturedAt,
      ),
    ).toEqual({ status: 'unavailable', reason: 'offline' });
  });
});
