import type { CurrencyCode } from '@repo/types';

import {
  CIMB_APP,
  delivered,
  GRAB_APP,
  GRABPAY,
  ledgerRows,
  MAYBANK,
  MAYBANK_APP,
  mockModel,
  openProposals,
  resetStore,
  run,
  seedRoutine,
  SHOPPING,
  store,
  T0,
  TNG,
  TNG_APP,
  VISA,
  wallet,
} from './pairing-fixture';
import {
  toFinanceTransaction,
  groupActivityDays,
  buildMoneyMonth,
} from '@repo/core';
import { walletBalanceForTest } from './wallet-balance';
import { markCaptureStatus } from '@/lib/notifications/capture-status';
import { undoPairing } from '@/lib/proposals/pairing';
import { approve } from '@/lib/proposals/review-actions';
import { listAwaitingReview } from '@/lib/supabase/proposed-transactions';
import { deviceCalendar } from '@/lib/dates/device-calendar';

let mockNextId = 0;
jest.mock('expo-crypto', () => ({
  randomUUID: () => `00000000-0000-4000-a000-${String(++mockNextId).padStart(12, '0')}`,
}));
jest.mock('@/lib/ai/client', () => ({ getAiClient: jest.fn() }));
jest.mock('@/lib/supabase/client', () => ({ getUserId: async () => 'user-1' }));
jest.mock('@/lib/notifications/capture-status', () => ({
  markCaptureStatus: jest.fn(),
  captureStatusAfterExtraction: jest.fn(),
}));
jest.mock('@/lib/store', () => {
  const { observable } = jest.requireActual('@legendapp/state');
  return {
    wallets$: observable({}),
    debts$: observable({}),
    debtActivities$: observable({}),
    splits$: observable({}),
    transactions$: observable({}),
    categories$: observable({}),
    categoryPrefs$: observable({}),
    proposedTransactions$: observable({}),
    autoAddRules$: observable({}),
    assertMigrated: () => {},
    isMigrated: () => true,
  };
});

const BANK_RELOAD = "MAYBANK: RM100.00 transferred to Touch 'n Go eWallet on 14/10 12:41.";
const TNG_RELOAD = 'Reload of RM100.00 via Online Banking was successful.';
const BANK_CARD_RELOAD = "MAYBANK: You've spent RM100.00 at TNG DIGITAL on 14/10 12:41.";

const bankReload = (minutes = 0) =>
  delivered(MAYBANK_APP, BANK_RELOAD, { amount: 100, type: 'expense', merchant: "Touch 'n Go eWallet" }, minutes);
const tngReload = (minutes = 0) =>
  delivered(TNG_APP, TNG_RELOAD, { amount: 100, type: 'income', merchant: null }, minutes);
const bankCardReload = (minutes = 0) =>
  delivered(MAYBANK_APP, BANK_CARD_RELOAD, { amount: 100, type: 'expense', merchant: 'TNG DIGITAL' }, minutes);

function transferShape(row: Record<string, unknown>) {
  return {
    type: row.type,
    from: row.wallet_id,
    to: row.transfer_to_wallet_id,
    amount: row.amount,
    category: row.category_id ?? null,
    merchant: row.merchant ?? null,
  };
}

const RELOAD = {
  type: 'transfer',
  from: MAYBANK,
  to: TNG,
  amount: '100.00',
  category: null,
  merchant: null,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockModel();
  resetStore([
    wallet(MAYBANK, 'Maybank', 'bank', MAYBANK_APP),
    wallet(TNG, "Touch 'n Go", 'ewallet', TNG_APP),
    wallet(GRABPAY, 'GrabPay', 'ewallet', GRAB_APP),
  ]);
});

describe('a reload funded from a bank', () => {
  it('joins the ledger as a transfer, marked Auto, from the bank alert alone', async () => {
    const result = await run(bankReload());

    expect(result.transactionId).toBeTruthy();
    expect(openProposals()).toEqual([]);
    expect(ledgerRows().map(transferShape)).toEqual([RELOAD]);
    expect(ledgerRows()[0]).toMatchObject({
      description: "Touch 'n Go reload",
      metadata: { ai_suggested: true, source: 'notification' },
    });
  });

  it('takes the capture id, so a run again after a kill finds the row and adds no second', async () => {
    const reload = bankReload();
    const first = await run(reload);
    const again = await run(reload);

    expect(first.transactionId).toBe(reload.id);
    expect(again).toMatchObject({ created: true, transactionId: reload.id });
    expect(ledgerRows().map((row) => row.id)).toEqual([reload.id]);
  });

  it('waits in Review as a transfer from the e-wallet alert alone, asking which wallet paid', async () => {
    const result = await run(tngReload());

    expect(result.proposalId).toBeTruthy();
    expect(ledgerRows()).toEqual([]);
    expect(openProposals()[0]).toMatchObject({
      type: 'transfer',
      wallet_id: null,
      transfer_to_wallet_id: TNG,
      description: "Touch 'n Go reload",
      ai_reasoning: "Looks like a Touch 'n Go reload. Which wallet paid for it?",
    });
  });

  it.each([
    ['the bank alert first', bankReload, tngReload],
    ['the e-wallet alert first', tngReload, bankReload],
    ['the e-wallet alert, then the bank calling it a purchase', tngReload, bankCardReload],
    ['the bank calling it a purchase, then the e-wallet alert', bankCardReload, tngReload],
  ])('ends as one transfer with %s, minutes apart', async (_name, first, second) => {
    await run(first(0));
    await run(second(4));

    expect(openProposals()).toEqual([]);
    expect(ledgerRows().map(transferShape)).toEqual([RELOAD]);
  });

  it('folds into a row already auto-added as spending', async () => {
    seedRoutine(MAYBANK, 'TNG DIGITAL');
    const auto = await run(
      delivered(MAYBANK_APP, "MAYBANK: You've spent RM50.00 at TNG DIGITAL on 14/10 12:41.", {
        amount: 50,
        type: 'expense',
        merchant: 'TNG DIGITAL',
      }),
    );
    expect(store.transactions$[auto.transactionId!].peek()!.type).toBe('expense');

    await run(
      delivered(
        TNG_APP,
        'Reload of RM50.00 via your card was successful.',
        { amount: 50, type: 'income', merchant: null },
        3,
      ),
    );

    expect(transferShape(store.transactions$[auto.transactionId!].peek()!)).toEqual({
      ...RELOAD,
      amount: '50.00',
    });
    expect(openProposals()).toEqual([]);
  });

  it('folds into a row the user already approved', async () => {
    await run(tngReload(0));
    const [card] = listAwaitingReview();
    await approve(card!, { walletId: MAYBANK });
    expect(ledgerRows().map(transferShape)).toEqual([RELOAD]);

    await run(bankReload(2));

    expect(ledgerRows().map(transferShape)).toEqual([RELOAD]);
    expect(openProposals()).toEqual([]);
  });

  it('keeps the second alert in the log as Same payment', async () => {
    const first = await run(bankReload(0));
    const second = tngReload(2);
    await run(second);
    expect(markCaptureStatus).toHaveBeenCalledWith(
      second.id,
      'same_payment',
      first.transactionId,
      undefined,
    );
  });

  it('Undo on the completing alert returns the capture it completed to Review', async () => {
    const first = tngReload(0);
    await run(first);
    const second = bankReload(2);
    await run(second);
    expect(ledgerRows()).toHaveLength(1);

    await undoPairing(second.id);

    expect(ledgerRows()).toEqual([]);
    const cards = openProposals();
    expect(cards.map((row) => row.id).sort()).toEqual([first.id, second.id].sort());
    expect(cards.find((row) => row.id === first.id)).toMatchObject({
      type: 'transfer',
      wallet_id: null,
      transfer_to_wallet_id: TNG,
      pairing: null,
      status: 'pending',
    });
    expect(markCaptureStatus).toHaveBeenCalledWith(first.id, 'waiting_for_review');
    expect(markCaptureStatus).toHaveBeenLastCalledWith(second.id, 'waiting_for_review');
  });

  it('creates nothing when redelivered', async () => {
    await run(bankReload(0));
    await run(tngReload(2));

    await expect(run(bankReload(0))).resolves.toMatchObject({ created: false });
    await expect(run(tngReload(2))).resolves.toMatchObject({ created: false });

    expect(ledgerRows()).toHaveLength(1);
  });

  it('stays spending in Review when the user has no wallet for that e-wallet', async () => {
    resetStore([wallet(MAYBANK, 'Maybank', 'bank', MAYBANK_APP)]);
    await run(bankReload());

    expect(ledgerRows()).toEqual([]);
    expect(openProposals()[0]).toMatchObject({
      type: 'expense',
      wallet_id: MAYBANK,
      ai_reasoning:
        "Looks like a Touch 'n Go reload. Add a Touch 'n Go wallet to count it as a transfer.",
    });
  });

  it('asks in Review for a DuitNow transfer, and never adds it unasked', async () => {
    const result = await run(
      delivered(
        MAYBANK_APP,
        "MAYBANK: DuitNow transfer of RM50.00 to ALI BIN ABU (Touch 'n Go eWallet) successful.",
        { amount: 50, type: 'expense', merchant: 'ALI BIN ABU' },
      ),
    );
    expect(result.proposalId).toBeTruthy();
    expect(openProposals()[0]).toMatchObject({ type: 'transfer', wallet_id: MAYBANK, transfer_to_wallet_id: TNG });
  });

  it('leaves prepaid airtime as spending', async () => {
    await run(
      delivered(TNG_APP, 'Payment of RM30.00 for Hotlink Reload was successful.', {
        amount: 30,
        type: 'expense',
        merchant: 'Hotlink',
      }),
    );
    expect(openProposals()[0]).toMatchObject({ type: 'expense', wallet_id: TNG, merchant: 'Hotlink' });
  });
});

describe('a credit-card bill payment', () => {
  const bankPaid = (minutes = 0) =>
    delivered(
      MAYBANK_APP,
      'MAYBANK: Payment of RM500.00 to Credit Card ending 1234 on 14/10 successful.',
      { amount: 500, type: 'expense', merchant: 'Credit Card' },
      minutes,
    );
  const issuerReceived = (minutes = 0) =>
    delivered(
      CIMB_APP,
      "We've received your credit card payment of RM500.00. Thank you.",
      { amount: 500, type: 'income', merchant: null },
      minutes,
    );
  const BILL = {
    type: 'transfer',
    from: MAYBANK,
    to: VISA,
    amount: '500.00',
    category: null,
    merchant: null,
  };

  beforeEach(() => {
    resetStore([
      wallet(MAYBANK, 'Maybank', 'bank', MAYBANK_APP),
      wallet(VISA, 'CIMB Visa', 'credit', CIMB_APP, '1234'),
    ]);
  });

  it('joins the ledger as a transfer, marked Auto, not spending', async () => {
    await run(bankPaid());
    expect(ledgerRows().map(transferShape)).toEqual([BILL]);
    expect(ledgerRows()[0]).toMatchObject({
      description: 'Credit card payment',
      metadata: { ai_suggested: true },
    });
  });

  it.each([
    ['the bank alert first', bankPaid, issuerReceived],
    ['the issuer alert first', issuerReceived, bankPaid],
  ])('ends as one transfer with %s', async (_name, first, second) => {
    await run(first(0));
    await run(second(6));
    expect(ledgerRows().map(transferShape)).toEqual([BILL]);
    expect(openProposals()).toEqual([]);
  });

  it('stays out of spending totals', async () => {
    await run(bankPaid());
    const rows = ledgerRows().flatMap((row) => toFinanceTransaction(row) ?? []);
    const now = new Date(T0 + 60_000);
    const budget = buildMoneyMonth(
      { transactions: rows, categories: [], budgets: [], monthlyTotalMinor: null, bills: [], overrides: [], debts: [] },
      { month: deviceCalendar.monthKey(now), currency: 'MYR' as CurrencyCode, now, calendar: deviceCalendar },
    );
    expect(rows).toHaveLength(1);
    expect(budget.spentMinor).toBe(0);
    expect(groupActivityDays(rows, deviceCalendar)[0]!.spentMinor).toBe(0);
    expect(walletBalanceForTest(rows, VISA)).toBe(50000);
  });

  it('creates nothing when redelivered', async () => {
    await run(bankPaid());
    await expect(run(bankPaid())).resolves.toMatchObject({ created: false });
    expect(ledgerRows()).toHaveLength(1);
  });

  it('stays spending in Review with no card wallet', async () => {
    resetStore([wallet(MAYBANK, 'Maybank', 'bank', MAYBANK_APP)]);
    await run(bankPaid());
    expect(ledgerRows()).toEqual([]);
    expect(openProposals()[0]).toMatchObject({
      type: 'expense',
      wallet_id: MAYBANK,
      ai_reasoning: 'Looks like a credit card payment. Add the card as a wallet to count it as a transfer.',
    });
  });
});

describe('Malaysian categories', () => {
  const preset = (id: string, name: string) => ({
    id,
    user_id: null,
    name,
    type: 'expense',
    icon: 'boom-gate',
    color: '#EAD978',
    is_active: true,
    display_order: 14,
    deleted: false,
  });
  const TOLLS = '00000000-0000-4000-8000-0000000000f2';

  beforeEach(() => {
    store.categories$[TOLLS].set(preset(TOLLS, 'Tolls'));
  });

  it('prefills Tolls on a card, and still asks', async () => {
    const result = await run(
      delivered(TNG_APP, 'Payment of RM5.40 to PLUS MALAYSIA BERHAD was successful.', {
        amount: 5.4,
        type: 'expense',
        merchant: 'PLUS MALAYSIA BERHAD',
      }),
    );
    expect(result.proposalId).toBeTruthy();
    expect(openProposals()[0]).toMatchObject({ category_id: TOLLS });
  });

  it("lets the user's history win over the hint", async () => {
    seedRoutine(TNG, 'PLUS MALAYSIA BERHAD');
    const result = await run(
      delivered(TNG_APP, 'Payment of RM5.40 to PLUS MALAYSIA BERHAD was successful.', {
        amount: 5.4,
        type: 'expense',
        merchant: 'PLUS MALAYSIA BERHAD',
      }),
    );
    expect(store.transactions$[result.transactionId!].peek()).toMatchObject({ category_id: SHOPPING });
  });

  it('leaves a reload with no Touch n Go wallet for the user to file', async () => {
    resetStore([wallet(MAYBANK, 'Maybank', 'bank', MAYBANK_APP)]);
    await run(bankReload());
    expect(openProposals()[0]).toMatchObject({ type: 'expense', category_id: null });
  });

  it('gives a reload that is a transfer no category', async () => {
    await run(tngReload());
    expect(openProposals()[0]).toMatchObject({ type: 'transfer', category_id: null });
  });
});

describe('spending totals', () => {
  const MYR = 'MYR' as CurrencyCode;
  const NOW = new Date(T0 + 60 * 60_000);

  it('leave the paired reload out on Home, Budget and Activity, and balances move', async () => {
    await run(bankReload(0));
    await run(tngReload(2));
    await run(
      delivered(MAYBANK_APP, "MAYBANK: You've spent RM12.00 at MAMAK on 14/10 13:00.", {
        amount: 12,
        type: 'expense',
        merchant: 'MAMAK',
      }, 20),
    );
    const [card] = listAwaitingReview();
    await approve(card!);

    const rows = ledgerRows().flatMap((row) => toFinanceTransaction(row) ?? []);
    const budget = buildMoneyMonth(
      { transactions: rows, categories: [], budgets: [], monthlyTotalMinor: null, bills: [], overrides: [], debts: [] },
      { month: deviceCalendar.monthKey(NOW), currency: MYR, now: NOW, calendar: deviceCalendar },
    );
    expect(rows).toHaveLength(2);
    expect(budget.spentMinor).toBe(1200);
    const today = groupActivityDays(
      [...rows].sort((a, b) => b.transactionDate.localeCompare(a.transactionDate)),
      deviceCalendar,
    )[0]!;
    expect(today.spentMinor).toBe(1200);
    expect(today.transactions.map((row) => row.type).sort()).toEqual(['expense', 'transfer']);
    expect(walletBalanceForTest(rows, MAYBANK)).toBe(-11200);
    expect(walletBalanceForTest(rows, TNG)).toBe(10000);
  });
});
