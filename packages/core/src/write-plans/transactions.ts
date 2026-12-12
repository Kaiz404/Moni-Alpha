import {
  minorToDecimal,
  receiptDetailsSchema,
  updateTransactionSchema,
  type CreateTransaction,
  type MinorAmount,
  type ReceiptDetails,
  type TransactionSource,
  type UpdateTransaction,
} from '@repo/types';

import { placeLocation, type Place } from '../read-model/places';
import type { FinanceTransaction } from '../read-model/types';
import { planSplitEdit, planSplitUndo } from './splits';
import {
  combine,
  planned,
  refused,
  type LedgerView,
  type PlanContext,
  type Planned,
  type StoredPatch,
  type StoredRow,
} from './types';

/**
 * The one transfer rule: a destination, two different wallets the ledger holds, one currency. The
 * Add page, Review and the background processor all ask it.
 */
export function checkTransfer(
  view: Pick<LedgerView, 'walletsById'>,
  walletId: string,
  transferToWalletId: string | null | undefined,
): Exclude<Planned, { kind: 'writes' }> | null {
  if (!transferToWalletId) return { kind: 'needsInput', field: 'destination' };
  if (walletId === transferToWalletId) return refused('Pick two different wallets.');
  const from = view.walletsById[walletId];
  const to = view.walletsById[transferToWalletId];
  if (!from || !to) return refused('Wallet not found');
  if (from.currency !== to.currency) return refused('Both wallets need the same currency.');
  return null;
}

/** A transaction takes its wallet's currency, so a row never mixes two. */
export function planTransaction(
  data: CreateTransaction,
  source: TransactionSource,
  view: Pick<LedgerView, 'walletsById'>,
  ctx: PlanContext,
  id: string = ctx.newId(),
): Planned<{ id: string }> {
  const row: StoredRow<'transactions'> = {
    id,
    user_id: ctx.userId,
    wallet_id: data.walletId,
    amount: minorToDecimal(data.amountMinor),
    currency: view.walletsById[data.walletId]?.currency ?? 'USD',
    type: data.type,
    analysis_excluded: data.analysisExcluded ?? false,
    debt_activity_id: data.debtActivityId ?? null,
    category_id: data.categoryId || null,
    transfer_to_wallet_id: data.transferToWalletId || null,
    linked_transaction_id: null,
    description: data.description || null,
    merchant: data.merchant || null,
    notes: data.notes || null,
    transaction_date: data.transactionDate || ctx.now,
    location_latitude: data.locationLatitude ?? null,
    location_longitude: data.locationLongitude ?? null,
    location_name: data.locationName || null,
    place_id: data.placeId ?? null,
    place_coords_at: data.placeCoordsAt ?? null,
    receipt_image_url: null,
    metadata: { ...data.metadata, source },
    deleted: false,
  };
  return planned({ insert: [{ table: 'transactions', row }] }, { id });
}

export type TransferInput = {
  fromWalletId: string;
  toWalletId: string;
  amountMinor: MinorAmount;
  description?: string | null;
  notes?: string | null;
  transactionDate?: string;
};

export function planTransfer(
  data: TransferInput,
  source: TransactionSource,
  view: Pick<LedgerView, 'walletsById'>,
  ctx: PlanContext,
): Planned<{ id: string }> {
  if (!Number.isInteger(data.amountMinor) || data.amountMinor <= 0) return refused('Enter an amount above zero.');
  const problem = checkTransfer(view, data.fromWalletId, data.toWalletId);
  if (problem) return problem;
  return planTransaction(
    {
      walletId: data.fromWalletId,
      transferToWalletId: data.toWalletId,
      amountMinor: data.amountMinor,
      type: 'transfer',
      categoryId: null,
      description: data.description ?? null,
      merchant: null,
      notes: data.notes ?? null,
      transactionDate: data.transactionDate,
    },
    source,
    view,
    ctx,
  );
}

/**
 * A new amount on a bill shared evenly re-plans its split in the same write: everyone's part follows
 * the bill. A bill split by amounts or items keeps its split, which then no longer adds up
 * (`splitForTransaction` gives `plan: null`) until the user fixes it. So does an even split the
 * re-plan can't write, such as one where someone already paid back more than their new part.
 */
function evenSplitFollows(id: string, amountMinor: MinorAmount, view: LedgerView, ctx: PlanContext): Planned<unknown> | null {
  const bill = view.transactionsById[id];
  const split = bill?.splitId ? view.splitsById[bill.splitId] : undefined;
  if (!bill || !split || bill.amountMinor === amountMinor) return null;
  const source = split.definition.sources.find((s) => s.transactionId === id);
  if (source?.method !== 'evenly') return null;
  const after = { ...view, transactionsById: { ...view.transactionsById, [id]: { ...bill, amountMinor } } };
  const plan = planSplitEdit(split.id, split.definition, after, ctx);
  return plan.kind === 'writes' ? plan : null;
}

/** A bill in a split stays an expense in the split's currency, which every share and debt is in. */
function splitBreaks(row: FinanceTransaction, edit: UpdateTransaction, view: LedgerView): boolean {
  if (edit.type !== undefined && edit.type !== row.type) return true;
  const wallet = edit.walletId === undefined ? undefined : view.walletsById[edit.walletId];
  return !!wallet && wallet.currency !== row.currency;
}

/** Debt-linked rows change only through their debt activity, which keeps the mirror and the debt in step. */
export function planTransactionEdit(
  id: string,
  data: UpdateTransaction,
  view: LedgerView,
  ctx: PlanContext,
): Planned<{ id: string }> {
  const row = view.transactionsById[id];
  if (row?.debtActivityId) {
    return refused('Debt-linked transactions must be changed from the debt activity.');
  }
  const parsed = updateTransactionSchema.safeParse(data);
  if (!parsed.success) return refused(parsed.error.errors[0]?.message ?? 'Invalid update');
  const p = parsed.data;
  if (row?.splitId && splitBreaks(row, p, view)) return refused('Change the split first');
  const patch: StoredPatch<'transactions'> = { updated_at: ctx.now };
  if (p.walletId !== undefined) patch.wallet_id = p.walletId;
  if (p.amountMinor !== undefined) patch.amount = minorToDecimal(p.amountMinor);
  if (p.type !== undefined) patch.type = p.type;
  if (p.analysisExcluded !== undefined) patch.analysis_excluded = p.analysisExcluded;
  if (p.categoryId !== undefined) patch.category_id = p.categoryId;
  if (p.transferToWalletId !== undefined) patch.transfer_to_wallet_id = p.transferToWalletId;
  if (p.description !== undefined) patch.description = p.description;
  if (p.merchant !== undefined) patch.merchant = p.merchant;
  if (p.notes !== undefined) patch.notes = p.notes;
  if (p.transactionDate !== undefined) patch.transaction_date = p.transactionDate;
  if (p.locationLatitude !== undefined) patch.location_latitude = p.locationLatitude;
  if (p.locationLongitude !== undefined) patch.location_longitude = p.locationLongitude;
  if (p.locationName !== undefined) patch.location_name = p.locationName;
  if (p.placeId !== undefined) patch.place_id = p.placeId;
  if (p.placeCoordsAt !== undefined) patch.place_coords_at = p.placeCoordsAt;
  if (p.walletId !== undefined) {
    const wallet = view.walletsById[p.walletId];
    if (!wallet) return refused('Wallet not found');
    patch.currency = wallet.currency;
  }
  const own = planned({ patch: [{ table: 'transactions', id, patch }] }, { id });
  const split = p.amountMinor === undefined ? null : evenSplitFollows(id, p.amountMinor, view, ctx);
  if (!split) return own;
  const both = combine<unknown>([own, split]);
  return both.kind === 'writes' ? planned(both.writes, { id }) : both;
}

/** One edit, such as a new category, across many rows: all of them or none. */
export function planTransactionsEdit(
  ids: readonly string[],
  data: UpdateTransaction,
  view: LedgerView,
  ctx: PlanContext,
): Planned<{ id: string }[]> {
  return combine(ids.map((id) => planTransactionEdit(id, data, view, ctx)));
}

/** Add a place: pins expenses that have none to one of the user's places, where its payments sit. */
export function planAddPlace(
  ids: readonly string[],
  place: Place,
  view: LedgerView,
  ctx: PlanContext,
): Planned<{ id: string }[]> {
  if (!ids.length) return refused('Pick an expense first.');
  const { latitude, longitude, locationName, placeId } = placeLocation(place);
  return planTransactionsEdit(
    ids,
    { locationLatitude: latitude, locationLongitude: longitude, locationName, ...(placeId ? { placeId } : {}) },
    view,
    ctx,
  );
}

/**
 * Deletes rows. A deleted bill leaves its split in the same write: the split is re-planned without it,
 * or undone when it was the split's only bill or the bills left can't be re-planned (a split by
 * amounts that no longer adds up). Refused when the undo is, because someone paid some back, and for a
 * debt's cash row, which goes with its debt activity as an edit does (a wallet's delete takes them with
 * its debts: `withDebtRows`).
 */
export function planTransactionsDelete(
  ids: readonly string[],
  view: LedgerView,
  ctx: PlanContext,
  { withDebtRows = false }: { withDebtRows?: boolean } = {},
): Planned<null> {
  if (!withDebtRows && ids.some((id) => view.transactionsById[id]?.debtActivityId))
    return refused('Debt-linked transactions must be changed from the debt activity.');
  const gone = new Set(ids);
  const splitIds = new Set(ids.flatMap((id) => view.transactionsById[id]?.splitId ?? []));
  const splits = [...splitIds].map((splitId) => {
    const split = view.splitsById[splitId];
    if (!split) return planned({}, null);
    const sources = split.definition.sources.filter((source) => !gone.has(source.transactionId));
    const replanned = sources.length ? planSplitEdit(splitId, { ...split.definition, sources }, view, ctx) : null;
    return replanned?.kind === 'writes' ? replanned : planSplitUndo(splitId, view, ctx);
  });
  const own = planned({ softDelete: ids.map((id) => ({ table: 'transactions' as const, id, at: ctx.now })) }, null);
  const all = combine<unknown>([...splits, own]);
  return all.kind === 'writes' ? planned(all.writes, null) : all;
}

/**
 * A receipt photo attached after the fact: its lines go on the transaction as `metadata.receipt`, for a
 * split by item. The amount, shop, date and category stay as the bank alert or the typed entry said.
 */
export function planReceiptDetails(
  id: string,
  details: ReceiptDetails,
  view: Pick<LedgerView, 'transactionsById'>,
  ctx: Pick<PlanContext, 'now'>,
): Planned<{ id: string }> {
  const row = view.transactionsById[id];
  if (!row) return refused('Transaction not found');
  if (row.type === 'transfer') return refused('A transfer has no receipt to split.');
  const parsed = receiptDetailsSchema.safeParse(details);
  if (!parsed.success) return refused(parsed.error.errors[0]?.message ?? 'Check this receipt.');
  return planned(
    { patch: [{ table: 'transactions', id, patch: { metadata: { ...row.metadata, receipt: parsed.data }, updated_at: ctx.now } }] },
    { id },
  );
}
