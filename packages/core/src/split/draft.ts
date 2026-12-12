import {
  ME,
  type ReceiptDetails,
  type SplitDefinition,
  type SplitPerson,
  type SplitShares,
  type SplitSource,
} from '@repo/types';

import { isSplitRefusal, planSplit } from './plan';
import { itemsFromReceipt } from './receipt';

export type SplitMethod = SplitSource['method'];

/** Who shares something. Null is everyone in the split, people added later too; a list is never empty and never everyone. */
export type Holders = string[] | null;

export type DraftItem = { label: string; amountMinor: number; people: Holders };

/** One bill as the split page edits it. Each way keeps its own state, so switching ways loses nothing. */
export type BillDraft = {
  transactionId: string;
  totalMinor: number;
  method: SplitMethod;
  evenly: Holders;
  amounts: Record<string, number>;
  /** Null until the bill has receipt lines or typed items. */
  items: DraftItem[] | null;
  receipt: ReceiptDetails | null;
};

export type SplitDraft = {
  currency: string;
  people: SplitPerson[];
  bills: BillDraft[];
  /** "Ben's turn": a face tapped first, so each item tapped puts that person on or takes them off. */
  turn: string | null;
};

/** A paid bill the split takes. */
export type SplitBill = { id: string; totalMinor: number; receipt: ReceiptDetails | null };

export const ME_PERSON: SplitPerson = { key: ME, name: 'Me' };

function receiptItems(receipt: ReceiptDetails | null, totalMinor: number): DraftItem[] | null {
  if (!receipt || receipt.lines.length === 0) return null;
  return itemsFromReceipt(receipt, totalMinor).items.map((item) => ({ ...item, people: null }));
}

function freshBill(bill: SplitBill): BillDraft {
  return {
    transactionId: bill.id,
    totalMinor: bill.totalMinor,
    method: 'evenly',
    evenly: null,
    amounts: {},
    items: receiptItems(bill.receipt, bill.totalMinor),
    receipt: bill.receipt,
  };
}

/** Keeps `people` in split order, and turns nobody or everybody into everyone. */
function holders(people: readonly string[], keys: readonly string[]): Holders {
  const kept = keys.filter((key) => people.includes(key));
  return kept.length === 0 || kept.length === keys.length ? null : kept;
}

/**
 * The page's starting state: a stored or drafted split as it was, else Me alone, evenly. Bills the
 * definition names that are not in `bills` drop out; `bills` it does not name join, evenly.
 */
export function startDraft(currency: string, bills: readonly SplitBill[], definition?: SplitDefinition | null): SplitDraft {
  if (!definition) return { currency, people: [ME_PERSON], bills: bills.map(freshBill), turn: null };
  const people = definition.people.some((person) => person.key === ME)
    ? definition.people.map((person) => (person.key === ME ? ME_PERSON : person))
    : [ME_PERSON, ...definition.people];
  const keys = people.map((person) => person.key);
  return {
    currency,
    people,
    turn: null,
    bills: bills.map((bill) => {
      const base = freshBill(bill);
      const source = definition.sources.find((each) => each.transactionId === bill.id);
      if (!source) return base;
      if (source.method === 'evenly') return { ...base, evenly: holders(source.people, keys) };
      if (source.method === 'amounts') return { ...base, method: 'amounts', amounts: { ...source.amounts } };
      return {
        ...base,
        method: 'items',
        items: source.items.map((item) => ({ label: item.label, amountMinor: item.amountMinor, people: holders(item.people, keys) })),
      };
    }),
  };
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A key for a new person: their name as a slug, unique in this split, never Me's. */
export function personKey(name: string, taken: ReadonlySet<string>): string {
  const base =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'person';
  let key = base === ME ? `${base}-2` : base;
  for (let n = 2; taken.has(key); n++) key = `${base}-${n}`;
  return key;
}

export type SplitAction =
  /** "Who was there?" with these names ticked. Me always stays; a name already there keeps its key. */
  | { type: 'people'; names: string[] }
  | { type: 'addPerson'; name: string }
  | { type: 'removePerson'; person: string }
  | { type: 'method'; bill: string; method: SplitMethod }
  | { type: 'toggleEvenly'; bill: string; person: string }
  | { type: 'amount'; bill: string; person: string; amountMinor: number }
  | { type: 'receipt'; bill: string; receipt: ReceiptDetails }
  /** The face picker done with these people ticked. */
  | { type: 'itemPeople'; bill: string; index: number; people: string[] }
  /** The face picker's tap on one face. */
  | { type: 'toggleItemPerson'; bill: string; index: number; person: string }
  /** A face tapped in Items: starts that person's turn, or ends it. */
  | { type: 'turn'; person: string }
  | { type: 'endTurn' }
  | { type: 'tapItem'; bill: string; index: number }
  | { type: 'editItem'; bill: string; index: number; label: string; amountMinor: number }
  | { type: 'addItem'; bill: string; label: string; amountMinor: number }
  | { type: 'removeItem'; bill: string; index: number };

function onBill(draft: SplitDraft, id: string, change: (bill: BillDraft) => BillDraft): SplitDraft {
  const bills = draft.bills.map((bill) => (bill.transactionId === id ? change(bill) : bill));
  return bills.every((bill, at) => bill === draft.bills[at]) ? draft : { ...draft, bills };
}

function onItem(bill: BillDraft, index: number, change: (item: DraftItem) => DraftItem): BillDraft {
  return bill.items ? { ...bill, items: bill.items.map((item, at) => (at === index ? change(item) : item)) } : bill;
}

/** Puts `person` on or takes them off; the last one on stays. */
function toggle(current: Holders, person: string, keys: readonly string[]): Holders {
  const on = current ?? keys;
  if (!on.includes(person)) return holders([...on, person], keys);
  return on.length > 1 ? holders(on.filter((key) => key !== person), keys) : current;
}

/**
 * A tap on an item in someone's turn: an item still shared by everyone becomes theirs alone, one
 * already on others takes them in too, and a second tap takes them off (back to everyone when
 * nobody is left).
 */
function tapInTurn(current: Holders, person: string, keys: readonly string[]): Holders {
  if (!current) return holders([person], keys);
  return holders(current.includes(person) ? current.filter((key) => key !== person) : [...current, person], keys);
}

function withPeople(draft: SplitDraft, names: readonly string[]): SplitDraft {
  const people: SplitPerson[] = [ME_PERSON];
  for (const name of names) {
    const trimmed = name.trim();
    if (!trimmed || sameName(trimmed, ME_PERSON.name) || people.some((person) => sameName(person.name, trimmed))) continue;
    const known = draft.people.find((person) => person.key !== ME && sameName(person.name, trimmed));
    people.push(known ?? { key: personKey(trimmed, new Set([...draft.people, ...people].map((p) => p.key))), name: trimmed });
  }
  const keys = people.map((person) => person.key);
  const keep = (list: Holders) => (list ? holders(list, keys) : null);
  return {
    ...draft,
    people,
    turn: draft.turn && keys.includes(draft.turn) ? draft.turn : null,
    bills: draft.bills.map((bill) => ({
      ...bill,
      evenly: keep(bill.evenly),
      amounts: Object.fromEntries(Object.entries(bill.amounts).filter(([key]) => keys.includes(key))),
      items: bill.items?.map((item) => ({ ...item, people: keep(item.people) })) ?? null,
    })),
  };
}

const othersNames = (draft: SplitDraft) => draft.people.filter((person) => person.key !== ME).map((person) => person.name);

export function splitReducer(draft: SplitDraft, action: SplitAction): SplitDraft {
  const keys = draft.people.map((person) => person.key);
  switch (action.type) {
    case 'people':
      return withPeople(draft, action.names);
    case 'addPerson':
      return withPeople(draft, [...othersNames(draft), action.name]);
    case 'removePerson':
      return withPeople(
        draft,
        draft.people.filter((person) => person.key !== ME && person.key !== action.person).map((person) => person.name),
      );
    case 'method':
      return { ...onBill(draft, action.bill, (bill) => ({ ...bill, method: action.method })), turn: null };
    case 'toggleEvenly':
      return onBill(draft, action.bill, (bill) => ({ ...bill, evenly: toggle(bill.evenly, action.person, keys) }));
    case 'amount':
      return onBill(draft, action.bill, (bill) => ({
        ...bill,
        amounts: { ...bill.amounts, [action.person]: Math.max(0, action.amountMinor) },
      }));
    case 'receipt':
      return onBill(draft, action.bill, (bill) =>
        bill.items || action.receipt.lines.length === 0
          ? bill
          : { ...bill, receipt: action.receipt, items: receiptItems(action.receipt, bill.totalMinor) },
      );
    case 'itemPeople':
      return onBill(draft, action.bill, (bill) => onItem(bill, action.index, (item) => ({ ...item, people: holders(action.people, keys) })));
    case 'toggleItemPerson':
      return onBill(draft, action.bill, (bill) =>
        onItem(bill, action.index, (item) => ({ ...item, people: toggle(item.people, action.person, keys) })),
      );
    case 'turn':
      return { ...draft, turn: draft.turn === action.person ? null : action.person };
    case 'endTurn':
      return { ...draft, turn: null };
    case 'tapItem': {
      const person = draft.turn;
      if (!person) return draft;
      return onBill(draft, action.bill, (bill) =>
        onItem(bill, action.index, (item) => ({ ...item, people: tapInTurn(item.people, person, keys) })),
      );
    }
    case 'editItem':
      return onBill(draft, action.bill, (bill) =>
        onItem(bill, action.index, (item) => ({
          ...item,
          label: action.label.trim() || item.label,
          amountMinor: Math.max(1, action.amountMinor),
        })),
      );
    case 'addItem':
      return onBill(draft, action.bill, (bill) => ({
        ...bill,
        items: [...(bill.items ?? []), { label: action.label.trim() || 'Item', amountMinor: Math.max(1, action.amountMinor), people: null }],
      }));
    case 'removeItem':
      return onBill(draft, action.bill, (bill) => {
        const items = bill.items?.filter((_, at) => at !== action.index) ?? [];
        if (items.length) return { ...bill, items };
        return { ...bill, items: null, method: bill.method === 'items' ? 'evenly' : bill.method };
      });
  }
}

/** Who shares a bill evenly or had an item: its own people, or everyone in the split. */
export function holdersOf(people: Holders, draft: Pick<SplitDraft, 'people'>): string[] {
  return people ?? draft.people.map((person) => person.key);
}

/** A bill's second line in a split of several: "By amounts", "By items", "Evenly, Me and Ben", "Evenly, 3 people". */
export function methodLine(bill: BillDraft, draft: Pick<SplitDraft, 'people'>): string {
  if (bill.method === 'amounts') return 'By amounts';
  if (bill.method === 'items') return 'By items';
  const keys = holdersOf(bill.evenly, draft);
  const people = draft.people.filter((person) => keys.includes(person.key));
  if (people.length === 2) return `Evenly, ${people[0]!.name} and ${people[1]!.name}`;
  return `Evenly, ${people.length} ${people.length === 1 ? 'person' : 'people'}`;
}

export function itemsMinor(bill: BillDraft): number {
  return (bill.items ?? []).reduce((sum, item) => sum + item.amountMinor, 0);
}

/** Tax, service charge, rounding and discounts: what the paid amount holds beyond the items. */
export function extrasMinor(bill: BillDraft): number {
  return bill.totalMinor - itemsMinor(bill);
}

/**
 * What Items says under the items: the extras, what the items add up to when they miss the
 * receipt's own lines, and the receipt's total when it differs from what was paid.
 */
export function itemsFoot(bill: BillDraft): { extrasMinor: number; itemsAddUpMinor: number | null; receiptSaysMinor: number | null } {
  const sum = itemsMinor(bill);
  const receipt = bill.receipt;
  const printed = receipt ? sum + (receipt.taxMinor ?? 0) + (receipt.serviceChargeMinor ?? 0) - (receipt.discountMinor ?? 0) : null;
  return {
    extrasMinor: bill.totalMinor - sum,
    itemsAddUpMinor: receipt && printed !== receipt.totalMinor ? sum : null,
    receiptSaysMinor: receipt && receipt.totalMinor !== bill.totalMinor ? receipt.totalMinor : null,
  };
}

/** What is still to give out in Amounts: the bill less what is typed. Below zero is too much. */
export function amountsLeft(bill: BillDraft): number {
  return bill.totalMinor - Object.values(bill.amounts).reduce((sum, value) => sum + value, 0);
}

function sourceOf(bill: BillDraft, draft: SplitDraft): SplitSource | null {
  if (bill.method === 'evenly') return { transactionId: bill.transactionId, method: 'evenly', people: holdersOf(bill.evenly, draft) };
  if (bill.method === 'amounts') {
    const amounts = Object.fromEntries(draft.people.map((person) => [person.key, bill.amounts[person.key] ?? 0]));
    return { transactionId: bill.transactionId, method: 'amounts', amounts };
  }
  if (!bill.items?.length) return null;
  return {
    transactionId: bill.transactionId,
    method: 'items',
    items: bill.items.map((item) => ({ label: item.label, amountMinor: item.amountMinor, people: holdersOf(item.people, draft) })),
    extrasMinor: extrasMinor(bill),
  };
}

/** What Record saves, or null while a bill has nothing to split by (Items with no items yet). */
export function definitionOf(draft: SplitDraft): SplitDefinition | null {
  const sources: SplitSource[] = [];
  for (const bill of draft.bills) {
    const source = sourceOf(bill, draft);
    if (!source) return null;
    sources.push(source);
  }
  return { currency: draft.currency, people: draft.people, sources };
}

export type BillPreview = { transactionId: string; shares: SplitShares };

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
    let shares: SplitShares = {};
    if (bill.method === 'amounts') shares = Object.fromEntries(Object.entries(bill.amounts).filter(([, value]) => value > 0));
    else {
      const source = sourceOf(bill, draft);
      const plan = source && planSplit({ currency: draft.currency, people: draft.people, sources: [source] }, { [bill.transactionId]: bill.totalMinor });
      if (plan && !isSplitRefusal(plan)) shares = plan.perSource[0]!.shares;
    }
    bills.push({ transactionId: bill.transactionId, shares });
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
