import { receiptDetailsSchema, type CurrencyCode, type MinorAmount, type ReceiptDetails } from '@repo/types';
import { describe, expect, it } from 'vitest';

import { createCalendar } from '../../calendar';
import type { FinanceTransaction } from '../../read-model/types';
import { alertForReceipt, receiptMatchText, type ReceiptCapture } from '../receipt-alert';

const UTC = createCalendar('UTC');
const KL = createCalendar('Asia/Kuala_Lumpur');

const RECEIPT: ReceiptDetails = receiptDetailsSchema.parse({
  totalMinor: 18640,
  lines: [{ name: 'Tiger', quantity: 4, amountMinor: 18640 }],
  subtotalMinor: null,
  taxMinor: null,
  serviceChargeMinor: null,
  discountMinor: null,
  linesMatchTotal: true,
});

const scan = (over: Partial<ReceiptCapture> = {}): ReceiptCapture => ({
  sourceType: 'image',
  amountMinor: 18640 as MinorAmount,
  currency: 'MYR',
  merchant: 'Kedai Laut',
  transactionDate: '2026-12-05T12:05:00.000Z',
  createdAt: '2026-12-05T12:30:00.000Z',
  receipt: RECEIPT,
  ...over,
});

const payment = (id: string, amountMinor: number, transactionDate: string, over: Partial<FinanceTransaction> = {}) =>
  ({
    id,
    type: 'expense',
    currency: 'MYR' as CurrencyCode,
    amountMinor: amountMinor as MinorAmount,
    transactionDate,
    merchant: 'KEDAI LAUT SDN BHD',
    walletId: 'maybank',
    splitId: null,
    debtActivityId: null,
    balanceCorrection: false,
    metadata: {},
    ...over,
  }) as FinanceTransaction;

const ledger = (...rows: FinanceTransaction[]) => ({ transactionsById: Object.fromEntries(rows.map((row) => [row.id, row])) });
const ALIASES = [{ rawKey: 'kdl', displayName: 'Kedai Laut' }];
const found = (rows: FinanceTransaction[], capture = scan(), calendar = UTC) =>
  alertForReceipt(ledger(...rows), capture, calendar, ALIASES)?.id ?? null;

describe('alertForReceipt', () => {
  it('finds the bank alert for the same amount on the same day', () => {
    expect(found([payment('maybank', 18640, '2026-12-05T12:00:00.000Z')])).toBe('maybank');
  });

  it('allows the paid amount or the receipt total, within 1%', () => {
    expect(found([payment('fee', 18800, '2026-12-05T12:00:00.000Z')])).toBe('fee');
    expect(found([payment('tip', 18900, '2026-12-05T12:00:00.000Z')])).toBeNull();
    const tipped = scan({ amountMinor: 20500 as MinorAmount });
    expect(found([payment('total', 18640, '2026-12-05T12:00:00.000Z')], tipped)).toBe('total');
    expect(found([payment('paid', 20500, '2026-12-05T12:00:00.000Z')], tipped)).toBe('paid');
  });

  it('allows the next or previous day and nothing further, in the user’s zone', () => {
    expect(found([payment('yesterday', 18640, '2026-12-04T15:00:00.000Z')], scan(), UTC)).toBe('yesterday');
    expect(found([payment('yesterday', 18640, '2026-12-04T15:00:00.000Z')], scan({ transactionDate: '2026-12-05T20:05:00.000Z' }), KL)).toBeNull();
    expect(found([payment('tomorrow', 18640, '2026-12-06T09:00:00.000Z')], scan(), UTC)).toBe('tomorrow');
    expect(found([payment('later', 18640, '2026-12-07T01:00:00.000Z')], scan(), UTC)).toBeNull();
  });

  it('uses when the capture was made when Moni read no date', () => {
    expect(found([payment('same', 18640, '2026-12-05T23:00:00.000Z')], scan({ transactionDate: null }), KL)).toBe('same');
  });

  it.each([
    ['another currency', { currency: 'SGD' as CurrencyCode }],
    ['income', { type: 'income' as const }],
    ['a transfer', { type: 'transfer' as const }],
    ['a bill in a split', { splitId: 's-1' }],
    ['a debt payment', { debtActivityId: 'a-1' }],
    ['a balance fix', { balanceCorrection: true }],
    ['a payment with receipt lines already', { metadata: { receipt: RECEIPT } }],
  ])('skips %s', (_, over) => {
    expect(found([payment('x', 18640, '2026-12-05T12:00:00.000Z', over)])).toBeNull();
  });

  it('takes the same day first, then the closest amount', () => {
    const rows = [
      payment('near-amount', 18700, '2026-12-05T12:00:00.000Z'),
      payment('exact-next-day', 18640, '2026-12-06T03:00:00.000Z'),
      payment('exact-same-day', 18640, '2026-12-05T09:00:00.000Z'),
    ];
    expect(found(rows)).toBe('exact-same-day');
    expect(found(rows.slice(0, 2))).toBe('near-amount');
    expect(found(rows.slice(1, 2))).toBe('exact-next-day');
  });

  it('never takes the same amount at another shop', () => {
    expect(found([payment('grab', 18640, '2026-12-05T12:00:00.000Z', { merchant: 'GRAB*1234 KL' })])).toBeNull();
    expect(found([payment('kopi', 18640, '2026-12-05T12:00:00.000Z', { merchant: 'Kedai Kopi Ah Seng' })])).toBeNull();
  });

  it('takes the same shop written another way, or under its merchant name', () => {
    expect(found([payment('upper', 18640, '2026-12-05T12:00:00.000Z', { merchant: 'KEDAI LAUT*4471' })])).toBe('upper');
    expect(found([payment('joined', 18640, '2026-12-05T12:00:00.000Z', { merchant: 'KEDAILAUT' })])).toBe('joined');
    expect(found([payment('alias', 18640, '2026-12-05T12:00:00.000Z', { merchant: 'KDL 0231' })])).toBe('alias');
  });

  it('goes by amount and day when either side has no merchant', () => {
    expect(found([payment('no-name', 18640, '2026-12-05T12:00:00.000Z', { merchant: null })])).toBe('no-name');
    expect(found([payment('maybank', 18640, '2026-12-05T12:00:00.000Z')], scan({ merchant: null }))).toBe('maybank');
  });

  it('matches only a scanned receipt with lines', () => {
    const rows = [payment('maybank', 18640, '2026-12-05T12:00:00.000Z')];
    expect(found(rows, scan({ sourceType: 'text' }))).toBeNull();
    expect(found(rows, scan({ receipt: null }))).toBeNull();
    expect(found(rows, scan({ receipt: { ...RECEIPT, lines: [] } }))).toBeNull();
  });
});

describe('receiptMatchText', () => {
  const sat = payment('maybank', 18640, '2026-12-05T12:00:00.000Z', { merchant: 'KDL 0231' });

  it("names the wallet, the shop under the user's name for it, and the day", () => {
    expect(receiptMatchText(sat, 'Maybank', ALIASES, KL)).toBe('Looks like your Maybank payment at Kedai Laut on Sat');
  });

  it('leaves out what the payment does not have', () => {
    expect(receiptMatchText({ ...sat, merchant: null }, 'Maybank', ALIASES, KL)).toBe('Looks like your Maybank payment on Sat');
    expect(receiptMatchText(sat, undefined, [], KL)).toBe('Looks like your payment at KDL 0231 on Sat');
  });
});
