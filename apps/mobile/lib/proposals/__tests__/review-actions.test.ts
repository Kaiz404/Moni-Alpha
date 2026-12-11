import type { Observable } from '@legendapp/state';
import type { MinorAmount } from '@repo/types';

import { editedProposal, retypeEdits } from '@repo/core';

import {
  approve,
  attachReceipt,
  moveBackToReview,
  notMine,
  undo,
} from '../review-actions';
import {
  drainImageUploadQueue,
  enqueueImageUpload,
  getPendingUploadCount,
} from '@/lib/receipts/upload-queue';
import { listAwaitingReview, listRecentlyReviewed } from '@/lib/supabase/proposed-transactions';

let mockNextId = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockNextId}` }));
jest.mock('@/lib/supabase/client', () => ({ getUserId: async () => 'user-1' }));
jest.mock('@/lib/notifications/capture-status', () => ({ markCaptureStatus: jest.fn() }));
jest.mock('@/lib/receipts/images', () => ({
  saveImageLocally: jest.fn(),
  uploadReceiptImage: async (_local: string, userId: string, id: string) => `${userId}/${id}.jpg`,
}));
jest.mock('@/lib/store', () => {
  const { observable } = jest.requireActual('@legendapp/state');
  return {
    wallets$: observable({}),
    debts$: observable({}),
    debtActivities$: observable({}),
    splits$: observable({}),
    transactions$: observable({}),
    proposedTransactions$: observable({}),
    autoAddRules$: observable({}),
    assertMigrated: () => {},
    isMigrated: () => true,
  };
});

type Rows = Observable<Record<string, Record<string, unknown>>>;
const { wallets$, transactions$, proposedTransactions$, autoAddRules$ } = jest.requireMock(
  '@/lib/store',
) as Record<'wallets$' | 'transactions$' | 'proposedTransactions$' | 'autoAddRules$', Rows>;

const MAYBANK = '00000000-0000-4000-8000-00000000000a';
const FOOD = '00000000-0000-4000-8000-0000000000f0';
const TNG = '00000000-0000-4000-8000-00000000000b';

function seed(id: string, over: Record<string, unknown> = {}) {
  proposedTransactions$[id].set({
    id,
    user_id: 'user-1',
    source_type: 'notification',
    source_app: 'com.maybank2u.life',
    notification_body: "MAYBANK: You've spent RM12.00 at GRAB on 14/10 12:41.",
    amount: '12.00',
    currency: 'MYR',
    type: 'expense',
    merchant: 'GRAB',
    wallet_id: MAYBANK,
    category_id: FOOD,
    status: 'pending',
    created_at: '2026-10-14T04:41:00.000Z',
    deleted: false,
    ...over,
  });
  const proposal = listAwaitingReview().find((p) => p.id === id);
  if (!proposal) throw new Error(`seed ${id} is not awaiting review`);
  return proposal;
}

const ledger = () =>
  Object.values(transactions$.peek()).filter((row) => row.deleted === false);

beforeEach(() => {
  wallets$.set({ [MAYBANK]: { id: MAYBANK, currency: 'MYR', deleted: false } });
  transactions$.set({});
  proposedTransactions$.set({});
  autoAddRules$.set({});
});

describe('approve', () => {
  it('writes a corrected type and drops the category Moni read for the old one', async () => {
    const proposal = seed('p1');

    const result = await approve(proposal, retypeEdits(proposal, 'income'));

    expect(result.status).toBe('done');
    expect(ledger()).toEqual([
      expect.objectContaining({ type: 'income', category_id: null, merchant: 'GRAB', amount: '12.00' }),
    ]);
  });

  it('asks where a capture corrected to a transfer goes, then writes it with no merchant', async () => {
    const proposal = seed('p1');
    const edits = retypeEdits(proposal, 'transfer');

    expect(await approve(proposal, edits)).toEqual({ status: 'needsInput', field: 'destination' });
    expect(ledger()).toEqual([]);

    wallets$[TNG].set({ id: TNG, currency: 'MYR', deleted: false });
    const result = await approve(proposal, { ...edits, transferToWalletId: TNG });

    expect(result.status).toBe('done');
    expect(ledger()).toEqual([
      expect.objectContaining({
        type: 'transfer',
        wallet_id: MAYBANK,
        transfer_to_wallet_id: TNG,
        category_id: null,
        merchant: null,
      }),
    ]);
  });

  it('drops the destination when a transfer is corrected to an expense', async () => {
    const proposal = seed('p1', {
      type: 'transfer',
      merchant: null,
      category_id: null,
      transfer_to_wallet_id: TNG,
    });

    const result = await approve(proposal, retypeEdits(proposal, 'expense'));

    expect(result.status).toBe('done');
    expect(ledger()).toEqual([
      expect.objectContaining({ type: 'expense', transfer_to_wallet_id: null }),
    ]);
  });

  it('brings the category back when the type returns to what Moni read', () => {
    const proposal = seed('p1');

    const away = retypeEdits(proposal, 'income');
    expect(editedProposal(proposal, away)).toMatchObject({ type: 'income', categoryId: null });
    const back = { ...away, ...retypeEdits(proposal, 'expense') };
    expect(editedProposal(proposal, back)).toMatchObject({ type: 'expense', categoryId: FOOD });
  });

  it("adds no Don't ask about similar rule for a capture Moni read as the wrong type", async () => {
    const proposal = seed('p1');

    await approve(proposal, { ...retypeEdits(proposal, 'income'), categoryId: FOOD, similar: true });

    expect(autoAddRules$.peek()).toEqual({});
  });

  it('asks for a wallet and writes nothing when none is picked', async () => {
    const proposal = seed('p1', { wallet_id: null });

    const result = await approve(proposal, { walletId: null });

    expect(result).toEqual({ status: 'needsInput', field: 'wallet' });
    expect(ledger()).toEqual([]);
    expect(proposedTransactions$.p1.status.peek()).toBe('pending');
  });

  it('writes the edited amount, merchant and category to the ledger and closes the capture', async () => {
    const proposal = seed('p1');
    const statuses: unknown[] = [];
    const stop = proposedTransactions$.p1.status.onChange(({ value }) => statuses.push(value));

    const result = await approve(proposal, {
      amountMinor: 1550 as MinorAmount,
      merchant: 'Grab Food ',
    });
    stop();

    expect(result.status).toBe('done');
    expect(ledger()).toEqual([
      expect.objectContaining({
        amount: '15.50',
        merchant: 'Grab Food',
        category_id: FOOD,
        wallet_id: MAYBANK,
        type: 'expense',
      }),
    ]);
    expect(statuses).toEqual(['approved']);
    expect(listAwaitingReview()).toEqual([]);
  });

  it('keeps the bank alert on the ledger row with the amount the alert said, not the edit', async () => {
    const proposal = seed('p1');

    await approve(proposal, { amountMinor: 1550 as MinorAmount });

    expect(ledger()).toEqual([
      expect.objectContaining({
        metadata: {
          source: 'notification',
          alert: {
            text: "MAYBANK: You've spent RM12.00 at GRAB on 14/10 12:41.",
            amountMinor: 1200,
            currency: 'MYR',
            key: expect.any(String),
            captureId: 'p1',
          },
        },
      }),
    ]);
  });

  it('keeps no alert for a capture that did not come from a notification', async () => {
    const proposal = seed('p1', { source_type: 'text', notification_body: null });

    await approve(proposal);

    expect(ledger()).toEqual([expect.objectContaining({ metadata: { source: 'moni' } })]);
  });

  it("adds an auto-add rule when Don't ask about similar is ticked", async () => {
    const proposal = seed('p1');

    await approve(proposal, { similar: true });

    expect(Object.values(autoAddRules$.peek())).toEqual([
      expect.objectContaining({
        merchant_key: 'grab',
        source_app: 'com.maybank2u.life',
        wallet_id: MAYBANK,
        category_id: FOOD,
        deleted: false,
      }),
    ]);
  });

  it('keeps an uploaded receipt photo on the approved transaction', async () => {
    const proposal = seed('p1', { source_type: 'image', source_image_uri: 'user-1/p1.jpg' });

    await approve(proposal);

    expect(ledger()).toEqual([expect.objectContaining({ receipt_image_url: 'user-1/p1.jpg' })]);
  });

  it('links a receipt photo that was still uploading to the transaction once it lands', async () => {
    const proposal = seed('p1', { source_type: 'image', source_image_uri: 'file:///receipts/p1.jpg' });
    enqueueImageUpload({
      target: 'proposal',
      id: 'p1',
      localUri: 'file:///receipts/p1.jpg',
      userId: 'user-1',
    });

    const result = await approve(proposal);
    if (result.status !== 'done') throw new Error(result.status);
    await drainImageUploadQueue();

    expect(ledger()).toEqual([
      expect.objectContaining({
        id: result.outcome.transactionId,
        receipt_image_url: `user-1/${result.outcome.transactionId}.jpg`,
      }),
    ]);
  });

  it('keeps a still-uploading photo across Approve, Undo and Approve, and drops the undone one', async () => {
    const local = 'file:///receipts/p1.jpg';
    const proposal = seed('p1', { source_type: 'image', source_image_uri: local });
    enqueueImageUpload({ target: 'proposal', id: 'p1', localUri: local, userId: 'user-1' });

    const first = await approve(proposal);
    if (first.status !== 'done') throw new Error(first.status);
    await undo(first.outcome);
    const second = await approve(proposal);
    if (second.status !== 'done') throw new Error(second.status);
    await drainImageUploadQueue();

    expect(ledger()).toEqual([
      expect.objectContaining({
        id: second.outcome.transactionId,
        receipt_image_url: `user-1/${second.outcome.transactionId}.jpg`,
      }),
    ]);
    expect(getPendingUploadCount()).toBe(0);
  });

  it("leaves a still-uploading photo with the capture when Undo takes a receipt back off a payment", async () => {
    const PAYMENT = '00000000-0000-4000-8000-0000000000a1';
    const local = 'file:///receipts/p1.jpg';
    transactions$[PAYMENT].set({
      id: PAYMENT,
      user_id: 'user-1',
      wallet_id: MAYBANK,
      type: 'expense',
      amount: '186.40',
      currency: 'MYR',
      merchant: 'MAYBANK*JALAN ALOR',
      transaction_date: '2026-10-14T04:41:00.000Z',
      metadata: { source: 'notification' },
      receipt_image_url: null,
      deleted: false,
    });
    const proposal = seed('p1', {
      source_type: 'image',
      source_image_uri: local,
      amount: '186.40',
      receipt: {
        totalMinor: 18640,
        lines: [{ name: 'Nasi lemak', quantity: 2, amountMinor: 18640 }],
        subtotalMinor: null,
        taxMinor: null,
        serviceChargeMinor: null,
        discountMinor: null,
        linesMatchTotal: true,
      },
    });
    enqueueImageUpload({ target: 'proposal', id: 'p1', localUri: local, userId: 'user-1' });

    const result = await attachReceipt(proposal, PAYMENT);
    if (result.status !== 'done') throw new Error(JSON.stringify(result));
    await undo(result.outcome);
    await drainImageUploadQueue();

    expect(transactions$[PAYMENT].receipt_image_url.peek()).toBeNull();
    expect(proposedTransactions$.p1.source_image_uri.peek()).toBe('user-1/p1.jpg');
    expect(getPendingUploadCount()).toBe(0);
  });

  it('Undo removes the ledger row and the rule, and the capture waits for review again', async () => {
    const proposal = seed('p1');
    const result = await approve(proposal, { similar: true });
    if (result.status !== 'done') throw new Error(result.status);

    await undo(result.outcome);

    expect(ledger()).toEqual([]);
    expect(Object.values(autoAddRules$.peek())).toEqual([
      expect.objectContaining({ merchant_key: 'grab', deleted: true }),
    ]);
    expect(listAwaitingReview().map((p) => p.id)).toEqual(['p1']);
    expect(proposedTransactions$.p1.peek()).toMatchObject({
      status: 'pending',
      reviewed_at: null,
      transaction_id: null,
      deleted: false,
    });
    expect(listRecentlyReviewed()).toEqual([]);
  });
});

describe('Not mine', () => {
  it('sets status to rejected, writes no ledger row, and Undo brings the capture back', async () => {
    const proposal = seed('p2');
    const statuses: unknown[] = [];
    const stop = proposedTransactions$.p2.status.onChange(({ value }) => statuses.push(value));

    const result = await notMine(proposal);
    stop();

    expect(statuses).toEqual(['rejected']);
    expect(ledger()).toEqual([]);
    expect(listAwaitingReview()).toEqual([]);

    if (result.status !== 'done') throw new Error(result.status);
    await undo(result.outcome);
    expect(listAwaitingReview().map((p) => p.id)).toEqual(['p2']);
    expect(proposedTransactions$.p2.peek()).toMatchObject({ status: 'pending', reviewed_at: null });
  });

  it('Move back to review puts a Not mine capture from Recently reviewed back in the deck', async () => {
    const { markCaptureStatus } = jest.requireMock('@/lib/notifications/capture-status') as {
      markCaptureStatus: jest.Mock;
    };
    await notMine(seed('p2'));
    const [reviewed] = listRecentlyReviewed();
    if (reviewed?.status !== 'rejected') throw new Error('expected a Not mine row');
    markCaptureStatus.mockClear();

    moveBackToReview({ ...reviewed, status: 'rejected' });

    expect(listAwaitingReview().map((p) => p.id)).toEqual(['p2']);
    expect(listRecentlyReviewed()).toEqual([]);
    expect(markCaptureStatus.mock.calls).toEqual([['p2', 'waiting_for_review']]);
  });
});
