import { receiptDetailsSchema, type MinorAmount, type ProposedTransaction, type ReceiptDetails } from '@repo/types';
import { describe, expect, it } from 'vitest';

import { projectFinance, type RawTable } from '../../read-model/projection';
import { applyToTables, type MemoryTables } from '../memory';
import { planReopen, planReview, type ReviewContext, type ReviewView } from '../review';
import type { StoredRow } from '../types';

const NOW = '2026-12-06T10:00:00.000Z';
const LATER = '2026-12-06T10:01:00.000Z';
const ALERT = '00000000-0000-4000-8000-0000000000a1';

const ctx = (): ReviewContext => ({
  userId: 'kai',
  now: NOW,
  newId: () => '00000000-0000-4000-8000-000000000001',
  isMigrated: () => true,
  reviewHistory: true,
  autoAddRules: true,
});

const RECEIPT: ReceiptDetails = receiptDetailsSchema.parse({
  totalMinor: 18640,
  lines: [
    { name: 'Nasi lemak', quantity: 2, amountMinor: 3000 },
    { name: 'Tiger', quantity: 4, amountMinor: 13740 },
  ],
  subtotalMinor: 16740,
  taxMinor: 1900,
  serviceChargeMinor: null,
  discountMinor: null,
  linesMatchTotal: false,
});

const START: MemoryTables = {
  wallets: {
    maybank: { id: 'maybank', user_id: 'kai', name: 'Maybank', type: 'bank', currency: 'MYR', initial_balance: '500.00', is_active: true, deleted: false },
  },
  transactions: {
    [ALERT]: {
      id: ALERT,
      user_id: 'kai',
      wallet_id: 'maybank',
      type: 'expense',
      amount: '186.40',
      currency: 'MYR',
      merchant: 'MAYBANK*JALAN ALOR',
      transaction_date: '2026-12-05T20:00:00.000Z',
      metadata: { source: 'notification', alert: { text: 'You spent RM186.40' } },
      receipt_image_url: null,
      deleted: false,
    },
  },
  proposed_transactions: {
    'p-1': { id: 'p-1', user_id: 'kai', source_type: 'image', status: 'pending', reviewed_at: null, transaction_id: null, deleted: false },
  },
};

function viewOf(tables: MemoryTables): ReviewView {
  const projection = projectFinance({
    wallets: (tables.wallets ?? {}) as RawTable,
    transactions: (tables.transactions ?? {}) as RawTable,
    categories: {},
    categoryPrefs: {},
    budgets: {},
    debts: {},
    debtActivities: {},
    proposals: {},
    splits: {},
  });
  return { walletsById: projection.walletsById, transactionsById: projection.transactionsById, autoAddRules: [] };
}

const scan = (over: Partial<ProposedTransaction> = {}): ProposedTransaction => ({
  id: 'p-1',
  userId: 'kai',
  sourceType: 'image',
  sourceApp: null,
  sourceText: null,
  sourceImageUri: 'kai/p-1.jpg',
  notificationTitle: null,
  notificationBody: null,
  notificationReceivedAt: null,
  aiReasoning: null,
  aiConfidence: 0.9,
  walletId: 'maybank',
  walletHint: null,
  transferToWalletId: null,
  transferToWalletHint: null,
  amountMinor: 18640 as MinorAmount,
  currency: 'MYR',
  type: 'expense',
  description: null,
  merchant: 'Jalan Alor Seafood',
  categoryId: null,
  categoryHint: null,
  transactionDate: '2026-12-05T20:05:00.000Z',
  createdAt: NOW,
  updatedAt: NOW,
  status: 'pending',
  reviewedAt: null,
  transactionId: null,
  pairing: null,
  receipt: RECEIPT,
  ...over,
});

describe('a scanned receipt in Review', () => {
  it('Approve puts the receipt lines on the new transaction', () => {
    const plan = planReview(scan(), { kind: 'approve' }, viewOf(START), ctx());
    if (plan.kind !== 'writes') throw new Error(plan.kind);
    expect(plan.writes.insert[0]!.row).toMatchObject({
      id: '00000000-0000-4000-8000-000000000001',
      amount: '186.40',
      receipt_image_url: 'kai/p-1.jpg',
      metadata: { source: 'camera', receipt: RECEIPT },
    });
  });

  it('Attach puts the lines and the photo on the payment, closes the capture and adds no spend', () => {
    const plan = planReview(scan(), { kind: 'attach', transactionId: ALERT }, viewOf(START), ctx());
    if (plan.kind !== 'writes') throw new Error(plan.kind);
    expect(plan.writes.insert).toEqual([]);
    expect(plan.writes.softDelete).toEqual([]);
    expect(plan.writes.patch).toEqual([
      {
        table: 'transactions',
        id: ALERT,
        patch: {
          metadata: { source: 'notification', alert: { text: 'You spent RM186.40' }, receipt: RECEIPT },
          receipt_image_url: 'kai/p-1.jpg',
          updated_at: NOW,
        },
      },
      {
        table: 'proposed_transactions',
        id: 'p-1',
        patch: { status: 'approved', reviewed_at: NOW, transaction_id: ALERT, updated_at: NOW },
      },
    ]);
    expect(plan.result).toEqual({
      decision: 'attach',
      transactionId: null,
      attached: { transactionId: ALERT, metadata: { source: 'notification', alert: { text: 'You spent RM186.40' } }, receiptImageUrl: null },
      rule: null,
      captureMarks: [],
    });
  });

  it('Undo of an Attach puts the payment back as it was and the capture back in Review', () => {
    const plan = planReview(scan(), { kind: 'attach', transactionId: ALERT }, viewOf(START), ctx());
    if (plan.kind !== 'writes') throw new Error(plan.kind);
    const after = applyToTables(START, plan.writes);
    const before = START.proposed_transactions!['p-1'] as StoredRow<'proposed_transactions'>;
    const reopen = planReopen(before, plan.result, true, { now: LATER });
    if (reopen.kind !== 'writes') throw new Error(reopen.kind);
    const back = applyToTables(after, reopen.writes);
    expect(back.transactions![ALERT]).toEqual({ ...START.transactions![ALERT], updated_at: LATER });
    expect(back.proposed_transactions!['p-1']).toMatchObject({ status: 'pending', transaction_id: null });
    expect(Object.keys(back.transactions!)).toEqual([ALERT]);
  });

  it('refuses an Attach without lines, to a payment that is gone, or to one in a split', () => {
    expect(planReview(scan({ receipt: null }), { kind: 'attach', transactionId: ALERT }, viewOf(START), ctx())).toEqual({
      kind: 'error',
      message: 'Moni read no lines on this receipt.',
    });
    expect(planReview(scan(), { kind: 'attach', transactionId: 'gone' }, viewOf(START), ctx())).toEqual({
      kind: 'error',
      message: 'That payment is gone',
    });
    const split = applyToTables(START, {
      insert: [],
      patch: [{ table: 'transactions', id: ALERT, patch: { split_id: 's-1', my_share: '46.60' } }],
      softDelete: [],
    });
    expect(planReview(scan(), { kind: 'attach', transactionId: ALERT }, viewOf(split), ctx())).toEqual({
      kind: 'error',
      message: 'That payment is in a split. Add the receipt from the split.',
    });
  });
});
