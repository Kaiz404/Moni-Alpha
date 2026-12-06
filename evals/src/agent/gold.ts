/** Picks bills from a seeded ledger and prices the split a right answer drafts, for the suites' build scripts. */
import { isSplitRefusal, itemsFromReceipt, planSplit, receiptDetails } from '@repo/core';
import type { FinanceTransaction } from '@repo/core/read-model';
import { ME, type SplitDefinition, type SplitSource } from '@repo/types';
import { toolContext } from './context.ts';
import type { LedgerFixture } from './ledger-kit.ts';
import type { DraftView } from './types.ts';

export const rows = (ledger: LedgerFixture, pick: (tx: FinanceTransaction) => boolean) =>
  Object.values(ledger.projection.transactionsById).filter(pick);
export const day = (ledger: LedgerFixture, tx: FinanceTransaction) =>
  toolContext(ledger).calendar.dayKey(tx.transactionDate);
export const idsOf = (txs: FinanceTransaction[]) => txs.map((tx) => tx.id).sort();

export function only(txs: FinanceTransaction[], what: string): FinanceTransaction {
  if (txs.length !== 1) throw new Error(`${what}: ${txs.length} rows`);
  return txs[0]!;
}

export const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** The split a right answer drafts, priced by planSplit; every bill even among everyone unless `source` says otherwise. */
export function splitView(
  bills: FinanceTransaction[],
  people: string[],
  source?: (bill: FinanceTransaction, keys: string[]) => SplitSource,
): DraftView {
  const keys = [ME, ...people.map(slug)];
  const definition: SplitDefinition = {
    currency: bills[0]!.currency,
    people: [{ key: ME, name: 'Me' }, ...people.map((name) => ({ key: slug(name), name }))],
    sources: bills.map(
      (bill) => source?.(bill, keys) ?? { transactionId: bill.id, method: 'evenly', people: keys },
    ),
  };
  const plan = planSplit(
    definition,
    Object.fromEntries(bills.map((b) => [b.id, Number(b.amountMinor)])),
  );
  if (isSplitRefusal(plan)) throw new Error(plan.error);
  const names = new Map(
    definition.people.map((p) => [p.key, p.key === ME ? 'me' : p.name.toLowerCase()]),
  );
  return {
    kind: 'split',
    currency: definition.currency,
    ids: idsOf(bills),
    shares: Object.fromEntries(Object.entries(plan.totals).map(([k, v]) => [names.get(k)!, v])),
  };
}

/**
 * A bill split by its receipt lines: `who` names the people (keys from `slug`, the user as `ME`) on
 * each line by its printed name; a line it leaves out is shared by everyone. Tax and service follow the lines.
 */
export function byLines(who: (label: string, everyone: string[]) => string[] | null) {
  return (bill: FinanceTransaction, everyone: string[]): SplitSource => {
    const details = receiptDetails(bill);
    if (!details) throw new Error(`${bill.merchant}: no receipt`);
    const { items, extrasMinor } = itemsFromReceipt(details, Number(bill.amountMinor));
    return {
      transactionId: bill.id,
      method: 'items',
      items: items.map((item) => ({ ...item, people: who(item.label, everyone) ?? everyone })),
      extrasMinor,
    };
  };
}
