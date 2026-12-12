import type { CurrencyCode, ExtractedTransaction, MinorAmount } from '@repo/types';
import { describe, expect, it } from 'vitest';

import type { FinanceTransaction, FinanceWallet } from '../../read-model/types';
import { draftFromExtraction, receiptFromResult, type ReadContext } from '../read';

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
  finish: 'soft',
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

  it("writes the total in the picked wallet's currency, not the first wallet's", () => {
    const yen = { ...wallet('suica', 'Suica'), currency: 'JPY' as CurrencyCode };
    const result = draftFromExtraction(
      { status: 'ok', extraction: { ...heard, amount: 1280, currency: 'JPY', walletId: 'suica', itemCount: 2 } },
      { ...context, wallets: [...context.wallets, yen] },
      capturedAt,
    );
    expect(result).toMatchObject({ status: 'ok', draft: { walletId: 'suica', evidence: 'Moni read 2 items and a total of ¥1,280.' } });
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

describe('the receipt lines', () => {
  const read = (receipt: string) => {
    const result = draftFromExtraction(
      JSON.parse(`{"status":"ok","extraction":{"amount":20.13,"type":"expense","merchant":"Kopitiam","reasoning":"Read a total.","receipt":${receipt}}}`),
      context,
      capturedAt,
    );
    if (result.status !== 'ok') throw new Error(`read ${result.status}`);
    return result.draft.receipt;
  };

  it('carries every line and extra in minor units', () => {
    expect(
      read(
        '{"lines":[{"name":"Kaya Toast Set","quantity":1,"amount":5.8},{"name":"Laksa","amount":7.5},{"name":"Teh Peng","quantity":2,"amount":4.4},{"name":"Kopi C","amount":1.8}],"subtotal":19.5,"tax":1.93,"serviceCharge":1.95,"discount":3.25,"linesMatchTotal":true}',
      ),
    ).toEqual({
      totalMinor: 2013,
      lines: [
        { name: 'Kaya Toast Set', quantity: 1, amountMinor: 580 },
        { name: 'Laksa', quantity: null, amountMinor: 750 },
        { name: 'Teh Peng', quantity: 2, amountMinor: 440 },
        { name: 'Kopi C', quantity: null, amountMinor: 180 },
      ],
      subtotalMinor: 1950,
      taxMinor: 193,
      serviceChargeMinor: 195,
      discountMinor: 325,
      linesMatchTotal: true,
    });
  });

  it.each([
    ['an older backend that leaves it out', 'null'],
    ['lines that are not an array', '{"lines":"see receipt","linesMatchTotal":true}'],
    ['no lines, only the tax', '{"lines":[],"tax":1.2,"linesMatchTotal":false}'],
    ['a price with more than two decimals', '{"lines":[{"name":"Laksa","amount":7.505}],"linesMatchTotal":false}'],
    ['a line with no price', '{"lines":[{"name":"Laksa"}],"linesMatchTotal":false}'],
    ['no match flag', '{"lines":[{"name":"Laksa","amount":7.5}]}'],
  ])('keeps no lines from %s and still reads the receipt', (_name, receipt) => {
    expect(read(receipt)).toBeNull();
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
        receipt: null,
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

  it('names no wallet pick when there is only one wallet to pay with', () => {
    const result = draftFromExtraction(
      { status: 'ok', extraction: heard },
      { ...context, wallets: [wallet('maybank', 'Maybank')], history: [] },
      capturedAt,
    );

    expect(result.status === 'ok' && result.draft.walletId).toBe('maybank');
    expect(result.status === 'ok' && result.draft.evidence).toBe('Heard an amount and a shop.');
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

describe('a receipt read for a transaction already added', () => {
  const result = (receipt: unknown) => ({ status: 'ok' as const, extraction: { ...heard, amount: 186.4, receipt } as ExtractedTransaction });

  it('keeps only the lines, with the total the receipt prints', () => {
    expect(receiptFromResult(result({ lines: [{ name: 'Set lunch', quantity: 4, amount: 168 }], serviceCharge: 18.4, linesMatchTotal: true }))).toEqual({
      totalMinor: 18640,
      lines: [{ name: 'Set lunch', quantity: 4, amountMinor: 16800 }],
      subtotalMinor: null,
      taxMinor: null,
      serviceChargeMinor: 1840,
      discountMinor: null,
      linesMatchTotal: true,
    });
  });

  it('has nothing to attach without lines or a read', () => {
    expect([
      receiptFromResult(result({ lines: [], tax: 1.2, linesMatchTotal: false })),
      receiptFromResult(result(undefined)),
      receiptFromResult({ status: 'skipped', reason: 'not a receipt' }),
      receiptFromResult({ status: 'unavailable', reason: 'timeout' }),
    ]).toEqual([null, null, null, null]);
  });
});
