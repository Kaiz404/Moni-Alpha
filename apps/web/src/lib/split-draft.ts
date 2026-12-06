import { formatMoney, isSplitRefusal, itemsFromReceipt, planSplit } from '@repo/core';
import { ME, minorToDecimal, type ReceiptDetails, type SplitDefinition, type SplitPerson, type SplitPlan, type SplitSource } from '@repo/types';
import { parseAmountDraft } from '@/lib/budget-view';

export type SplitMethod = SplitSource['method'];

export type DraftItem = { label: string; amountMinor: number; people: string[] };

/** One bill as the split view edits it. Each way keeps its own state, so switching tabs loses nothing typed. */
export type BillSplit = {
  id: string;
  totalMinor: number;
  method: SplitMethod;
  evenly: string[];
  /** Typed amounts per person key, as written. */
  amounts: Record<string, string>;
  /** Null until the bill has receipt lines or typed items. */
  items: DraftItem[] | null;
  receipt: ReceiptDetails | null;
};

export type SplitDraft = { currency: string; people: SplitPerson[]; bills: BillSplit[] };

export type DraftBill = { id: string; totalMinor: number; receipt: ReceiptDetails | null };

const keysOf = (people: readonly SplitPerson[]) => people.map((person) => person.key);

const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((key) => b.includes(key));

function itemsOfReceipt(receipt: ReceiptDetails | null, totalMinor: number, people: string[]): DraftItem[] | null {
  if (!receipt || receipt.lines.length === 0) return null;
  return itemsFromReceipt(receipt, totalMinor).items.map((item) => ({ ...item, people }));
}

/** The view's starting state: a stored or drafted definition when there is one, else Me alone, evenly. */
export function startDraft(currency: string, bills: readonly DraftBill[], definition?: SplitDefinition): SplitDraft {
  const people = definition?.people.length ? definition.people : [{ key: ME, name: 'Me' }];
  const everyone = keysOf(people);
  return {
    currency,
    people,
    bills: bills.map((bill) => {
      const source = definition?.sources.find((each) => each.transactionId === bill.id);
      return {
        id: bill.id,
        totalMinor: bill.totalMinor,
        method: source?.method ?? 'evenly',
        evenly: source?.method === 'evenly' ? source.people : everyone,
        amounts:
          source?.method === 'amounts' ? Object.fromEntries(Object.entries(source.amounts).map(([key, minor]) => [key, minorToDecimal(minor)])) : {},
        items: source?.method === 'items' ? source.items.map((item) => ({ ...item })) : itemsOfReceipt(bill.receipt, bill.totalMinor, everyone),
        receipt: bill.receipt,
      };
    }),
  };
}

/** A key for a new person: their name as a slug, unique in this split. */
export function personKey(name: string, taken: readonly string[]): string {
  const base = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'person';
  let key = base === ME ? `${base}-2` : base;
  for (let n = 2; taken.includes(key); n += 1) key = `${base}-${n}`;
  return key;
}

/** Adds someone by name. A share that had everyone (evenly, or an item) takes them in too. A name already there is left alone. */
export function addPerson(draft: SplitDraft, name: string): SplitDraft {
  const trimmed = name.trim();
  if (!trimmed || draft.people.some((person) => person.name.toLowerCase() === trimmed.toLowerCase())) return draft;
  const everyone = keysOf(draft.people);
  const key = personKey(trimmed, everyone);
  const joins = (keys: string[]) => (sameSet(keys, everyone) ? [...keys, key] : keys);
  return {
    ...draft,
    people: [...draft.people, { key, name: trimmed }],
    bills: draft.bills.map((bill) => ({
      ...bill,
      evenly: joins(bill.evenly),
      items: bill.items?.map((item) => ({ ...item, people: joins(item.people) })) ?? null,
    })),
  };
}

/** Takes someone out. Me stays. A share left with nobody goes back to everyone. */
export function removePerson(draft: SplitDraft, key: string): SplitDraft {
  if (key === ME) return draft;
  const people = draft.people.filter((person) => person.key !== key);
  const everyone = keysOf(people);
  const without = (keys: string[]) => {
    const left = keys.filter((each) => each !== key);
    return left.length ? left : everyone;
  };
  return {
    ...draft,
    people,
    bills: draft.bills.map((bill) => {
      const amounts = Object.fromEntries(Object.entries(bill.amounts).filter(([each]) => each !== key));
      return { ...bill, evenly: without(bill.evenly), amounts, items: bill.items?.map((item) => ({ ...item, people: without(item.people) })) ?? null };
    }),
  };
}

function updateBill(draft: SplitDraft, billId: string, change: (bill: BillSplit) => BillSplit): SplitDraft {
  return { ...draft, bills: draft.bills.map((bill) => (bill.id === billId ? change(bill) : bill)) };
}

export const setMethod = (draft: SplitDraft, billId: string, method: SplitMethod) => updateBill(draft, billId, (bill) => ({ ...bill, method }));

export const setAmount = (draft: SplitDraft, billId: string, key: string, text: string) =>
  updateBill(draft, billId, (bill) => ({ ...bill, amounts: { ...bill.amounts, [key]: text } }));

/** Puts someone in or out of an even split; the last one in stays. */
export function toggleEvenly(draft: SplitDraft, billId: string, key: string): SplitDraft {
  return updateBill(draft, billId, (bill) => {
    if (!bill.evenly.includes(key)) return { ...bill, evenly: keysOf(draft.people).filter((each) => each === key || bill.evenly.includes(each)) };
    return bill.evenly.length > 1 ? { ...bill, evenly: bill.evenly.filter((each) => each !== key) } : bill;
  });
}

/** Puts someone on an item or takes them off; an item always keeps one person. */
export function toggleOnItem(draft: SplitDraft, billId: string, index: number, key: string): SplitDraft {
  return updateBill(draft, billId, (bill) => ({
    ...bill,
    items:
      bill.items?.map((item, at) => {
        if (at !== index) return item;
        if (!item.people.includes(key)) return { ...item, people: keysOf(draft.people).filter((each) => each === key || item.people.includes(each)) };
        return item.people.length > 1 ? { ...item, people: item.people.filter((each) => each !== key) } : item;
      }) ?? null,
  }));
}

/** Whether `key` is marked as having had an item in their turn: on it, and the item no longer shared by everyone. */
export function hadInTurn(draft: SplitDraft, people: readonly string[], key: string): boolean {
  return people.includes(key) && !sameSet(people, keysOf(draft.people));
}

/**
 * A tap on an item in someone's turn ("Ben's turn"): an item still shared by everyone becomes theirs alone, one
 * that isn't takes them in too, and a second tap takes them off again (back to everyone when nobody is left).
 */
export function tapInTurn(draft: SplitDraft, billId: string, index: number, key: string): SplitDraft {
  const everyone = keysOf(draft.people);
  return updateBill(draft, billId, (bill) => ({
    ...bill,
    items:
      bill.items?.map((item, at) => {
        if (at !== index) return item;
        if (sameSet(item.people, everyone)) return { ...item, people: [key] };
        if (!item.people.includes(key)) return { ...item, people: everyone.filter((each) => each === key || item.people.includes(each)) };
        const left = item.people.filter((each) => each !== key);
        return { ...item, people: left.length ? left : everyone };
      }) ?? null,
  }));
}

/** Changes an item's name or amount in place; an empty name or an unreadable amount keeps what was there. */
export function editItem(draft: SplitDraft, billId: string, index: number, label: string, amount: string): SplitDraft {
  const amountMinor = parseAmountDraft(amount);
  return updateBill(draft, billId, (bill) => ({
    ...bill,
    items: bill.items?.map((item, at) => (at === index ? { ...item, label: label.trim() || item.label, amountMinor: amountMinor ?? item.amountMinor } : item)) ?? null,
  }));
}

/** Adds a typed item, shared by everyone. */
export function addItem(draft: SplitDraft, billId: string, label: string, amount: string): SplitDraft {
  const amountMinor = parseAmountDraft(amount);
  if (!label.trim() || !amountMinor) return draft;
  return updateBill(draft, billId, (bill) => ({ ...bill, items: [...(bill.items ?? []), { label: label.trim(), amountMinor, people: keysOf(draft.people) }] }));
}

export function removeItem(draft: SplitDraft, billId: string, index: number): SplitDraft {
  return updateBill(draft, billId, (bill) => {
    const items = bill.items?.filter((_, at) => at !== index) ?? null;
    return { ...bill, items: items?.length ? items : null, method: items?.length ? bill.method : bill.method === 'items' ? 'evenly' : bill.method };
  });
}

/** Receipt lines read after the view opened: they fill Items, shared by everyone, and Items is picked. */
export function withReceipt(draft: SplitDraft, billId: string, receipt: ReceiptDetails): SplitDraft {
  return updateBill(draft, billId, (bill) => ({ ...bill, receipt, method: 'items', items: itemsOfReceipt(receipt, bill.totalMinor, keysOf(draft.people)) }));
}

const itemsSum = (items: readonly DraftItem[]) => items.reduce((sum, item) => sum + item.amountMinor, 0);

/** What the Items view says under the items. */
export function itemsFoot(bill: BillSplit): { extrasMinor: number; itemsAddUpMinor: number | null; receiptSaysMinor: number | null } {
  const sum = itemsSum(bill.items ?? []);
  const receipt = bill.receipt;
  const printed = receipt ? sum + (receipt.taxMinor ?? 0) + (receipt.serviceChargeMinor ?? 0) - (receipt.discountMinor ?? 0) : null;
  return {
    extrasMinor: bill.totalMinor - sum,
    itemsAddUpMinor: receipt && printed !== receipt.totalMinor ? sum : null,
    receiptSaysMinor: receipt && receipt.totalMinor !== bill.totalMinor ? receipt.totalMinor : null,
  };
}

/** What is still to give out in Amounts: the bill less what is typed. */
export function amountsLeft(bill: BillSplit): number {
  return bill.totalMinor - Object.values(bill.amounts).reduce((sum, text) => sum + (parseAmountDraft(text) ?? 0), 0);
}

function sourceOf(bill: BillSplit): SplitSource | null {
  if (bill.method === 'evenly') return { transactionId: bill.id, method: 'evenly', people: bill.evenly };
  if (bill.method === 'amounts') {
    const amounts = Object.fromEntries(
      Object.entries(bill.amounts)
        .map(([key, text]) => [key, parseAmountDraft(text) ?? 0] as const)
        .filter(([, minor]) => minor > 0),
    );
    return { transactionId: bill.id, method: 'amounts', amounts };
  }
  if (!bill.items?.length) return null;
  return { transactionId: bill.id, method: 'items', items: bill.items, extrasMinor: itemsFoot(bill).extrasMinor };
}

export function definitionOf(draft: SplitDraft): SplitDefinition | null {
  const sources = draft.bills.map(sourceOf);
  if (sources.some((source) => source === null)) return null;
  return { currency: draft.currency as SplitDefinition['currency'], people: draft.people, sources: sources as SplitSource[] };
}

/** The amounts the pinned bar and the rows show, or null while the split can't be recorded yet. */
export function previewOf(draft: SplitDraft): SplitPlan | null {
  if (draft.people.length < 2) return null;
  const definition = definitionOf(draft);
  if (!definition) return null;
  const plan = planSplit(definition, Object.fromEntries(draft.bills.map((bill) => [bill.id, bill.totalMinor])));
  return isSplitRefusal(plan) ? null : plan;
}

/** "Evenly, 3 people", "Evenly, Me and Ben", "Amounts", "By item": a bill's row in a split of several. */
export function methodLine(bill: BillSplit, people: readonly SplitPerson[]): string {
  if (bill.method === 'amounts') return 'Amounts';
  if (bill.method === 'items') return 'By item';
  if (bill.evenly.length === people.length) return `Evenly, ${people.length} people`;
  const names = people.filter((person) => bill.evenly.includes(person.key)).map((person) => person.name);
  return names.length === 1 ? `All on ${names[0]}` : `Evenly, ${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** The pinned bar's words for the state the split is in. */
export function recordBlocker(draft: SplitDraft): string | null {
  if (draft.people.length < 2) return 'Add who was there';
  for (const bill of draft.bills) {
    if (bill.method === 'items' && !bill.items?.length) return 'Add the items';
    if (bill.method === 'amounts' && amountsLeft(bill) !== 0) return `${formatMoney(Math.abs(amountsLeft(bill)), draft.currency)} ${amountsLeft(bill) > 0 ? 'left to split' : 'too much'}`;
  }
  return null;
}

type Splittable = { id: string; userId: string; type: string; currency: string; debtActivityId: string | null; analysisExcluded: boolean; splitId: string | null };

/** The bills a selection can split together: the user's own expenses, not a debt's row, kept in spending, not split yet, in the first one's currency. */
export function splittable(transactions: readonly Splittable[], userId: string): string[] {
  const own = transactions.filter(
    (transaction) => transaction.userId === userId && transaction.type === 'expense' && !transaction.debtActivityId && !transaction.analysisExcluded && !transaction.splitId,
  );
  return own.filter((transaction) => transaction.currency === own[0]?.currency).map((transaction) => transaction.id);
}
