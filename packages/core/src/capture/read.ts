import {
  decimalToMinor,
  extractedReceiptSchema,
  receiptDetailsSchema,
  type ExtractResult,
  type ExtractedTransaction,
  type MinorAmount,
  type ReceiptDetails,
} from '@repo/types';

import { knownCurrencyCode } from '../currencies';
import { formatMoney } from '../glossary';
import { merchantKey } from '../read-model/merchants';
import { compactWalletNames } from '../read-model/transaction-row';
import type { FinanceCategory, FinanceTransaction, FinanceWallet } from '../read-model/types';
import { guessCategory } from './category-guess';
import { resolveOccurredAt } from './occurred-at';

export type ReadContext = {
  /** Every wallet, main-currency ones first: the first stands in when nothing else picks one. */
  wallets: FinanceWallet[];
  categories: Pick<FinanceCategory, 'id' | 'name' | 'type' | 'isActive'>[];
  /** Newest first. */
  history: FinanceTransaction[];
  defaultWalletId: string | null;
};

/** What Moni filled in from what it heard, read or was told, for the user to check before adding. */
export type ReadDraft = {
  kind: 'expense' | 'income';
  merchant: string;
  amountMinor: MinorAmount;
  categoryId: string | null;
  walletId: string | null;
  /** ISO time the purchase happened. */
  transactionDate: string;
  /** The one line that says why Moni filled the fields as it did. */
  evidence: string;
  /** How many items the receipt lists; null when the reader has no count. Never edited. */
  itemCount: number | null;
  /** The receipt's priced lines and extras, saved with the transaction as `metadata.receipt`; null when none. */
  receipt: ReceiptDetails | null;
};

/** `unreadable`: Moni found no amount. `unavailable`: the reader could not be reached. */
export type ReadFailure = 'unreadable' | 'unavailable';

export type ReadDraftResult = { status: 'ok'; draft: ReadDraft } | { status: ReadFailure; reason: string };

const UNREADABLE = "Moni couldn't find a total";
const MAX_RECEIPT_ITEMS = 200;

/** The wire is cast, not parsed, so an older or odd reader can send anything here. */
export function receiptItemCount(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_RECEIPT_ITEMS ? value : null;
}

/** The reader's receipt lines in minor units; null when it read no lines or sent something the schema refuses. */
export function receiptFromExtraction(extraction: Pick<ExtractedTransaction, 'amount' | 'receipt'>): ReceiptDetails | null {
  const wire = extractedReceiptSchema.safeParse(extraction.receipt);
  if (!wire.success || wire.data.lines.length === 0) return null;
  const minor = (amount: number | undefined) => (amount === undefined ? null : decimalToMinor(amount));
  try {
    const parsed = receiptDetailsSchema.safeParse({
      totalMinor: decimalToMinor(extraction.amount),
      lines: wire.data.lines.map((line) => ({ name: line.name, quantity: line.quantity ?? null, amountMinor: decimalToMinor(line.amount) })),
      subtotalMinor: minor(wire.data.subtotal),
      taxMinor: minor(wire.data.tax),
      serviceChargeMinor: minor(wire.data.serviceCharge),
      discountMinor: minor(wire.data.discount),
      linesMatchTotal: wire.data.linesMatchTotal,
    });
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * A receipt read for a transaction already in the ledger (a bank alert or a typed entry): only its
 * lines, never a new transaction. Null when the reader found no total or no lines.
 */
export function receiptFromResult(result: ExtractResult): ReceiptDetails | null {
  if (result.status !== 'ok') return null;
  return receiptFromExtraction(result.extraction);
}

/** "1 item", "6 items": the check page and the Added row both say it this way. */
export function itemsLabel(count: number): string {
  return `${count} item${count === 1 ? '' : 's'}`;
}

function categoryFor(extraction: ExtractedTransaction, kind: ReadDraft['kind'], context: ReadContext): string | null {
  return guessCategory(
    { type: kind, merchant: extraction.merchant, text: extraction.description, sourceApp: null, categoryHint: extraction.categoryHint },
    context.history,
    context.categories,
  ).prefill;
}

/** The picked wallet's currency, else the receipt's own when it is a real code, else the first wallet's. */
function readCurrency(walletId: string | null, extraction: ExtractedTransaction, context: ReadContext): string {
  const picked = context.wallets.find((wallet) => wallet.id === walletId)?.currency;
  return picked ?? knownCurrencyCode(extraction.currency) ?? context.wallets[0]?.currency ?? 'USD';
}

/** The wallet the words named, else the one that paid this shop last, else the default. */
function walletFor(extraction: ExtractedTransaction, context: ReadContext): { walletId: string | null; evidence: string | null } {
  const ids = new Set(context.wallets.map((wallet) => wallet.id));
  if (extraction.walletId && ids.has(extraction.walletId)) {
    return { walletId: extraction.walletId, evidence: null };
  }
  const [only, ...others] = context.wallets;
  if (only && others.length === 0) return { walletId: only.id, evidence: null };
  const key = merchantKey(extraction.merchant);
  const visits = key ? context.history.filter((row) => ids.has(row.walletId) && merchantKey(row.merchant) === key) : [];
  const last = visits[0];
  if (last) {
    const streak = visits.findIndex((row) => row.walletId !== last.walletId);
    const count = streak === -1 ? visits.length : streak;
    const name = compactWalletNames(context.wallets)[last.walletId];
    return {
      walletId: last.walletId,
      evidence: `You didn't say a wallet. ${name} paid your last ${count === 1 ? '' : `${count} `}${extraction.merchant} visit${count === 1 ? '' : 's'}.`,
    };
  }
  const fallback =
    (context.defaultWalletId && ids.has(context.defaultWalletId) ? context.defaultWalletId : null) ?? context.wallets[0]?.id ?? null;
  const name = context.wallets.find((w) => w.id === fallback)?.name;
  return { walletId: fallback, evidence: name ? `You didn't say a wallet. Moni picked ${name}.` : null };
}

/** Turns the reader's extraction into the draft the user checks, or says why it cannot. */
export function draftFromExtraction(result: ExtractResult, context: ReadContext, capturedAt: Date): ReadDraftResult {
  if (result.status !== 'ok') {
    return {
      status: result.status === 'unavailable' ? 'unavailable' : 'unreadable',
      reason: result.status === 'unavailable' ? result.reason : UNREADABLE,
    };
  }
  const extraction = result.extraction;
  const amountMinor = decimalToMinor(extraction.amount ?? 0) as MinorAmount;
  if (amountMinor <= 0 || extraction.type === 'transfer') {
    return { status: 'unreadable', reason: UNREADABLE };
  }
  const kind = extraction.type;
  const wallet = walletFor(extraction, context);
  const itemCount = receiptItemCount(extraction.itemCount);
  const read =
    itemCount === null
      ? null
      : `Moni read ${itemsLabel(itemCount)} and a total of ${formatMoney(amountMinor, readCurrency(wallet.walletId, extraction, context))}.`;
  return {
    status: 'ok',
    draft: {
      kind,
      merchant: extraction.merchant ?? extraction.description ?? '',
      amountMinor,
      categoryId: categoryFor(extraction, kind, context),
      walletId: wallet.walletId,
      transactionDate: resolveOccurredAt(extraction.occurredAt, capturedAt),
      evidence: read ? [read, wallet.evidence].filter(Boolean).join(' ') : (wallet.evidence ?? extraction.reasoning),
      itemCount,
      receipt: receiptFromExtraction(extraction),
    },
  };
}
