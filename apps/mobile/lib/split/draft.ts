import { isSplitRefusal, itemsFromReceipt, planSplit } from '@repo/core';
import {
  ME,
  type ReceiptDetails,
  type SplitDefinition,
  type SplitPerson,
  type SplitShares,
  type SplitSource,
} from '@repo/types';

export type SplitMethod = SplitSource['method'];

/** A receipt line on the split page. `people` null is everyone in the split, which is how every item starts. */
export type DraftItem = { label: string; amountMinor: number; people: string[] | null };

export type BillDraft = {
  transactionId: string;
  totalMinor: number;
  method: SplitMethod;
  /** People left out of this bill's even split. Everyone else shares it, people added later too. */
  leftOut: string[];
  amounts: Record<string, number>;
  /** Null until the bill has a read receipt. */
  items: DraftItem[] | null;
};

export type SplitDraft = {
  currency: string;
  people: SplitPerson[];
  bills: BillDraft[];
  /** "Ben's turn": a face tapped first, so each item tapped ticks or unticks that person. */
  turn: string | null;
};

export type Bill = { id: string; amountMinor: number; receipt: ReceiptDetails | null };

export const ME_PERSON: SplitPerson = { key: ME, name: 'Me' };

function receiptItems(bill: Bill): DraftItem[] | null {
  if (!bill.receipt || bill.receipt.lines.length === 0) return null;
  return itemsFromReceipt(bill.receipt, bill.amountMinor).items.map((item) => ({ ...item, people: null }));
}

function freshBill(bill: Bill): BillDraft {
  return {
    transactionId: bill.id,
    totalMinor: bill.amountMinor,
    method: 'evenly',
    leftOut: [],
    amounts: {},
    items: receiptItems(bill),
  };
}

export function freshDraft(currency: string, bills: readonly Bill[]): SplitDraft {
  return { currency, people: [ME_PERSON], bills: bills.map(freshBill), turn: null };
}

/**
 * A stored or drafted split as the page edits it. Bills it names that are not in `bills` drop out;
 * `bills` it does not name join, evenly.
 */
export function draftFromDefinition(definition: SplitDefinition, bills: readonly Bill[]): SplitDraft {
  const people = definition.people.some((person) => person.key === ME)
    ? definition.people.map((person) => (person.key === ME ? ME_PERSON : person))
    : [ME_PERSON, ...definition.people];
  const keys = people.map((person) => person.key);
  const everyone = (list: string[]) => keys.every((key) => list.includes(key)) && list.length === keys.length;
  return {
    currency: definition.currency,
    people,
    turn: null,
    bills: bills.map((bill) => {
      const source = definition.sources.find((each) => each.transactionId === bill.id);
      const base = freshBill(bill);
      if (!source) return base;
      if (source.method === 'evenly')
        return { ...base, leftOut: keys.filter((key) => !source.people.includes(key)) };
      if (source.method === 'amounts') return { ...base, method: 'amounts', amounts: { ...source.amounts } };
      return {
        ...base,
        method: 'items',
        items: source.items.map((item) => ({
          label: item.label,
          amountMinor: item.amountMinor,
          people: everyone(item.people) ? null : [...item.people],
        })),
      };
    }),
  };
}

const slug = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'person';

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function newKey(name: string, taken: ReadonlySet<string>): string {
  const base = slug(name);
  let key = base === ME ? `${base}-2` : base;
  for (let n = 2; taken.has(key); n++) key = `${base}-${n}`;
  return key;
}

export type SplitAction =
  /** "Who was there?" closed with these names ticked. Me always stays. */
  | { type: 'people'; names: string[] }
  | { type: 'method'; bill: string; method: SplitMethod }
  | { type: 'toggleEvenly'; bill: string; person: string }
  | { type: 'amount'; bill: string; person: string; amountMinor: number }
  | { type: 'receipt'; bill: string; receipt: ReceiptDetails }
  | { type: 'itemPeople'; bill: string; index: number; people: string[] }
  | { type: 'turn'; person: string }
  | { type: 'tapItem'; bill: string; index: number }
  | { type: 'editItem'; bill: string; index: number; label: string; amountMinor: number }
  | { type: 'addItem'; bill: string; label: string; amountMinor: number };

function onBill(draft: SplitDraft, id: string, change: (bill: BillDraft) => BillDraft): SplitDraft {
  return { ...draft, bills: draft.bills.map((bill) => (bill.transactionId === id ? change(bill) : bill)) };
}

function onItem(bill: BillDraft, index: number, change: (item: DraftItem) => DraftItem): BillDraft {
  return bill.items ? { ...bill, items: bill.items.map((item, at) => (at === index ? change(item) : item)) } : bill;
}

/** Nobody, or everybody, on an item is the same as the start: shared by everyone. */
function itemPeople(people: string[], keys: readonly string[]): string[] | null {
  const kept = keys.filter((key) => people.includes(key));
  return kept.length === 0 || kept.length === keys.length ? null : kept;
}

function withPeople(draft: SplitDraft, names: string[]): SplitDraft {
  const people: SplitPerson[] = [ME_PERSON];
  for (const name of names) {
    const trimmed = name.trim();
    if (!trimmed || sameName(trimmed, ME_PERSON.name) || people.some((person) => sameName(person.name, trimmed))) continue;
    const known = draft.people.find((person) => person.key !== ME && sameName(person.name, trimmed));
    people.push(known ?? { key: newKey(trimmed, new Set([...draft.people, ...people].map((p) => p.key))), name: trimmed });
  }
  const keys = people.map((person) => person.key);
  const keep = (list: string[]) => list.filter((key) => keys.includes(key));
  return {
    ...draft,
    people,
    turn: draft.turn && keys.includes(draft.turn) ? draft.turn : null,
    bills: draft.bills.map((bill) => ({
      ...bill,
      leftOut: keep(bill.leftOut),
      amounts: Object.fromEntries(Object.entries(bill.amounts).filter(([key]) => keys.includes(key))),
      items: bill.items?.map((item) => ({ ...item, people: item.people ? itemPeople(item.people, keys) : null })) ?? null,
    })),
  };
}

export function splitReducer(draft: SplitDraft, action: SplitAction): SplitDraft {
  const keys = draft.people.map((person) => person.key);
  switch (action.type) {
    case 'people':
      return withPeople(draft, action.names);
    case 'method':
      return { ...onBill(draft, action.bill, (bill) => ({ ...bill, method: action.method })), turn: null };
    case 'toggleEvenly':
      return onBill(draft, action.bill, (bill) => ({
        ...bill,
        leftOut: bill.leftOut.includes(action.person)
          ? bill.leftOut.filter((key) => key !== action.person)
          : [...bill.leftOut, action.person],
      }));
    case 'amount':
      return onBill(draft, action.bill, (bill) => ({
        ...bill,
        amounts: { ...bill.amounts, [action.person]: Math.max(0, action.amountMinor) },
      }));
    case 'receipt':
      return onBill(draft, action.bill, (bill) =>
        bill.items ? bill : { ...bill, items: receiptItems({ id: bill.transactionId, amountMinor: bill.totalMinor, receipt: action.receipt }) },
      );
    case 'itemPeople':
      return onBill(draft, action.bill, (bill) =>
        onItem(bill, action.index, (item) => ({ ...item, people: itemPeople(action.people, keys) })),
      );
    case 'turn':
      return { ...draft, turn: draft.turn === action.person ? null : action.person };
    case 'tapItem': {
      const person = draft.turn;
      if (!person) return draft;
      return onBill(draft, action.bill, (bill) =>
        onItem(bill, action.index, (item) => {
          // An item still shared by everyone becomes this person's on the first tap of their turn.
          if (!item.people) return { ...item, people: itemPeople([person], keys) };
          const next = item.people.includes(person)
            ? item.people.filter((key) => key !== person)
            : [...item.people, person];
          return { ...item, people: itemPeople(next, keys) };
        }),
      );
    }
    case 'editItem':
      return onBill(draft, action.bill, (bill) =>
        onItem(bill, action.index, (item) => ({ ...item, label: action.label.trim() || item.label, amountMinor: Math.max(1, action.amountMinor) })),
      );
    case 'addItem':
      return onBill(draft, action.bill, (bill) => ({
        ...bill,
        items: [...(bill.items ?? []), { label: action.label.trim() || 'Item', amountMinor: Math.max(1, action.amountMinor), people: null }],
      }));
  }
}

/** Who had an item: its own people, or everyone in the split. */
export function itemHolders(item: DraftItem, draft: Pick<SplitDraft, 'people'>): string[] {
  return item.people ?? draft.people.map((person) => person.key);
}

export function itemsMinor(bill: BillDraft): number {
  return (bill.items ?? []).reduce((sum, item) => sum + item.amountMinor, 0);
}

/** Tax, service charge, rounding and discounts: what the paid amount holds beyond the items. */
export function extrasMinor(bill: BillDraft): number {
  return bill.totalMinor - itemsMinor(bill);
}

function sourceOf(bill: BillDraft, draft: SplitDraft): SplitSource | null {
  const keys = draft.people.map((person) => person.key);
  if (bill.method === 'evenly') {
    const people = keys.filter((key) => !bill.leftOut.includes(key));
    return people.length ? { transactionId: bill.transactionId, method: 'evenly', people } : null;
  }
  if (bill.method === 'amounts') {
    const amounts = Object.fromEntries(keys.map((key) => [key, bill.amounts[key] ?? 0]));
    return { transactionId: bill.transactionId, method: 'amounts', amounts };
  }
  if (!bill.items?.length) return null;
  return {
    transactionId: bill.transactionId,
    method: 'items',
    items: bill.items.map((item) => ({ label: item.label, amountMinor: item.amountMinor, people: itemHolders(item, draft) })),
    extrasMinor: extrasMinor(bill),
  };
}

/** What Record saves, or null while a bill has nothing to split by (Items with no receipt read). */
export function definitionOf(draft: SplitDraft): SplitDefinition | null {
  const sources: SplitSource[] = [];
  for (const bill of draft.bills) {
    const source = sourceOf(bill, draft);
    if (!source) return null;
    sources.push(source);
  }
  return { currency: draft.currency, people: draft.people, sources };
}

export type BillPreview = {
  transactionId: string;
  shares: SplitShares;
  /** Amounts only: the bill less what is typed. Record waits for zero. */
  leftMinor: number;
};

export type SplitPreview = {
  bills: BillPreview[];
  totals: SplitShares;
  myShareMinor: number;
  /** Every bill is shared exactly, someone else has a part, and no part is below zero. */
  recordable: boolean;
};

function add(into: SplitShares, from: SplitShares) {
  for (const [key, value] of Object.entries(from)) into[key] = (into[key] ?? 0) + value;
}

/**
 * The live numbers for the page and its pinned bar. Each bill goes through `planSplit` alone, so a
 * bill still being typed shows what is typed while the others show their shares.
 */
export function previewSplit(draft: SplitDraft): SplitPreview {
  const bills: BillPreview[] = [];
  const totals: SplitShares = {};
  for (const bill of draft.bills) {
    const source = sourceOf(bill, draft);
    const typed = bill.method === 'amounts' ? Object.values(bill.amounts).reduce((sum, v) => sum + v, 0) : bill.totalMinor;
    let shares: SplitShares = {};
    if (bill.method === 'amounts') shares = Object.fromEntries(Object.entries(bill.amounts).filter(([, v]) => v > 0));
    else if (source) {
      const plan = planSplit({ currency: draft.currency, people: draft.people, sources: [source] }, { [bill.transactionId]: bill.totalMinor });
      if (!isSplitRefusal(plan)) shares = plan.perSource[0]!.shares;
    }
    bills.push({ transactionId: bill.transactionId, shares, leftMinor: bill.totalMinor - typed });
    add(totals, shares);
  }
  const definition = definitionOf(draft);
  const whole = definition
    ? planSplit(definition, Object.fromEntries(draft.bills.map((bill) => [bill.transactionId, bill.totalMinor])))
    : null;
  const recordable =
    whole !== null &&
    !isSplitRefusal(whole) &&
    draft.people.length >= 2 &&
    Object.entries(whole.totals).some(([key, value]) => key !== ME && value > 0) &&
    whole.perSource.every((source) => Object.values(source.shares).every((value) => value >= 0));
  return { bills, totals, myShareMinor: totals[ME] ?? 0, recordable };
}

/** A C4 row's second line: how this bill is shared. */
export function methodLine(bill: BillDraft, draft: SplitDraft): string {
  if (bill.method === 'amounts') return 'By amounts';
  if (bill.method === 'items') return 'By items';
  const people = draft.people.filter((person) => !bill.leftOut.includes(person.key));
  if (people.length === 2) return `Evenly, ${people[0]!.name} and ${people[1]!.name}`;
  return `Evenly, ${people.length} ${people.length === 1 ? 'person' : 'people'}`;
}
