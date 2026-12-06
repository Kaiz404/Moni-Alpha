import {
  ME,
  splitDefinitionSchema,
  type SplitDefinition,
  type SplitPerson,
  type SplitSource,
} from '@repo/types';
import { z } from 'zod/v4';

import { monthOf } from '../../calendar';
import { weekdayShort } from '../../glossary';
import { countsAsSpending } from '../../ledger';
import type { FinanceTransaction } from '../../read-model/types';
import { receiptDetails, receiptMismatch } from '../../receipts';
import { isSplitRefusal, planSplit } from '../../split/plan';
import { itemsFromReceipt } from '../../split/receipt';
import { draftAfter, type CategoryAfter, type CategoryDraft } from '../draft';
import {
  agentLedger,
  MAX_ROWS,
  money,
  moneyMonthOf,
  resolveRange,
  rangeFields,
  rowFilterFields,
  rowView,
  type RowShape,
  selectRowsAnyCurrency,
  shortHash,
  sumMinor,
  txFilterSchema,
  type AgentLedger,
  type TxFilter,
} from './ledger';
import { defineTool, type AgentDraft } from './types';

const MAX_DRAFT_ROWS = 200;
const CONFIRM = 'Nothing is saved until the user confirms the card.';

type Picked = FinanceTransaction[] | { error: string; byCurrency?: CurrencyGroup[] };
type CurrencyGroup = { currency: string; count: number; total: string; bills: BillView[] };
type BillView = RowShape & { weekday: string; merchant: string };

const billView = (ledger: AgentLedger, tx: FinanceTransaction): BillView => ({
  id: tx.id,
  date: ledger.dayOf(tx),
  weekday: weekdayShort(ledger.dayOf(tx)),
  merchant: ledger.merchantOf(tx),
  amount: money(Number(tx.amountMinor), tx.currency),
});

/** The rows' currencies in order, each with its rows. */
function byCurrency(rows: readonly FinanceTransaction[]): [string, FinanceTransaction[]][] {
  const groups = new Map<string, FinanceTransaction[]>();
  for (const tx of rows) groups.set(tx.currency, [...(groups.get(tx.currency) ?? []), tx]);
  return [...groups].sort(([a], [b]) => a.localeCompare(b));
}

/**
 * Rows named by id, or picked by a filter; spending only. A filter without a currency reads every
 * currency, so bills in another one are never silently left out.
 */
function pickSpending(
  ledger: AgentLedger,
  ids: readonly string[] | undefined,
  filter: TxFilter | undefined,
): Picked {
  let rows: FinanceTransaction[];
  if (ids?.length) {
    const byId = new Map(ledger.transactions.map((tx) => [tx.id, tx]));
    const missing = ids.filter((id) => !byId.has(id));
    if (missing.length) return { error: `no transaction ${missing.slice(0, 3).join(', ')}` };
    rows = [...new Set(ids)].map((id) => byId.get(id)!);
  } else if (filter) {
    rows = selectRowsAnyCurrency(ledger, filter, resolveRange(filter, ledger.today), 'expense');
  } else {
    return { error: 'give ids or a filter; a bill id is in get_receipt or search_transactions' };
  }
  rows = rows.filter(countsAsSpending);
  if (!rows.length) return { error: 'no spending matches; only expenses can be changed or split' };
  if (rows.length > MAX_DRAFT_ROWS)
    return { error: `${rows.length} rows match; narrow it to ${MAX_DRAFT_ROWS} or fewer` };
  return rows;
}

/** A category change reads one currency's budgets, so rows in several are listed for the model to pick. */
function oneCurrency(ledger: AgentLedger, rows: FinanceTransaction[]): Picked {
  const groups = byCurrency(rows);
  if (groups.length === 1) return rows;
  return {
    error: `the rows are in more than one currency (${groups.map(([c]) => c).join(', ')}) and one draft takes one: call this tool again once per currency, all in the same round, each with filter.currency or that currency's ids. Ask the user first only when they may not want every currency.`,
    byCurrency: groups.map(([currency, these]) => ({
      currency,
      count: these.length,
      total: money(sumMinor(these), currency),
      bills: these.slice(0, 5).map((tx) => billView(ledger, tx)),
    })),
  };
}

const rowsFields = {
  ids: z
    .array(z.string())
    .min(1)
    .max(MAX_DRAFT_ROWS)
    .optional()
    .describe('Transaction ids from search_transactions.'),
  filter: txFilterSchema.optional().describe('Instead of ids: every expense this filter finds.'),
};

export const draftChangeCategory = defineTool({
  name: 'draft_change_category',
  description: `Drafts moving expenses to another category, by ids or by a filter, with what it does to this month's budgets. ${CONFIRM}`,
  label: 'Drafting the change',
  kind: 'draft',
  input: z.strictObject({
    ...rowsFields,
    categoryId: z.string().describe('The category to move them to, from get_context.'),
  }),
  run(ctx, { ids, filter, categoryId }) {
    const ledger = agentLedger(ctx);
    const to = ledger.categories[categoryId];
    if (!to || !to.isActive || to.type === 'income')
      return { result: { error: `no expense category ${categoryId}; get ids from get_context` } };
    const rows = pickSpending(ledger, ids, filter);
    if ('error' in rows) return { result: rows };
    const picked = oneCurrency(ledger, rows);
    if ('error' in picked) return { result: picked };
    const moving = picked.filter((tx) => tx.categoryId !== to.id);
    if (!moving.length) return { result: { error: `they are already in ${to.name}` } };
    const currency = moving[0]!.currency;
    const sources = new Set(moving.map((tx) => tx.categoryId));
    const only = sources.size === 1 ? [...sources][0] : null;
    const draft: CategoryDraft = {
      from: only ? { id: only, name: ledger.categoryNames[only] ?? 'No category' } : null,
      to: { id: to.id, name: to.name },
      alreadyThere: null,
      rows: moving.map((tx) => ({
        id: tx.id,
        type: tx.type,
        analysisExcluded: tx.analysisExcluded,
        debtActivityId: tx.debtActivityId,
        merchant: tx.merchant,
        categoryId: tx.categoryId,
        amountMinor: Number(tx.amountMinor),
        day: ledger.dayOf(tx),
        name: ledger.merchantOf(tx),
      })),
      totalMinor: sumMinor(moving),
    };
    const thisMonth = monthOf(ledger.today);
    const month = moneyMonthOf(ledger, thisMonth, currency);
    const spends = new Map([...month.budgeted, ...month.unbudgeted].map((c) => [c.categoryId, c]));
    const after = draftAfter(draft, thisMonth, (id) => {
      const spend = spends.get(id);
      return {
        spentMinor: spend ? Number(spend.spentMinor) : 0,
        budgetMinor: spend?.budgetMinor == null ? null : Number(spend.budgetMinor),
      };
    });
    const afterView = (c: CategoryAfter) => ({
      name: c.name,
      spentAfter: money(c.afterMinor, currency),
      budget: c.budgetMinor === null ? null : money(c.budgetMinor, currency),
    });
    return {
      result: {
        currency,
        count: moving.length,
        total: money(draft.totalMinor, currency),
        from: draft.from?.name ?? 'several categories',
        to: to.name,
        rows: moving.slice(0, MAX_ROWS).map((tx) => rowView(ledger, tx)),
        thisMonthAfter: {
          to: afterView(after.to),
          ...(after.from ? { from: afterView(after.from) } : {}),
        },
        note: CONFIRM,
      },
      drafts: [{ kind: 'category', draft }],
    };
  },
});

const ME_NAMES = new Set(['me', 'i', 'myself']);

/** A stand-in for a person the user has not named: "Friend 1", "flatmate 2", "guest", "Person A". */
const PLACEHOLDER =
  /^(?:my\s+)?(?:friend|flatmate|roommate|housemate|person|guest|colleague|coworker|co-worker|buddy|mate)s?(?:\s*#?\s*(?:\d+|[a-z]))?$/i;

/** Names that are the same person: "Ben" and " ben ". */
const sameName = (name: string) => name.normalize('NFKC').trim().toLowerCase();

/**
 * A person's key in the split: a slug of the name, or for a name with no Latin letters (陈伟) or
 * one whose slug is taken, the slug with a short hash of the name.
 */
function personKey(name: string, taken: ReadonlySet<string>): string {
  const slug = name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 54);
  return slug && !taken.has(slug) ? slug : `${slug || 'p'}-${shortHash(sameName(name))}`;
}

const personList = z.array(z.string().trim().min(1).max(120)).min(1).max(20);

const billId = z
  .string()
  .optional()
  .describe('The bill this share is for. Leave out when the split has one bill.');

const billShareSchema = z.discriminatedUnion('method', [
  z.strictObject({
    id: billId,
    method: z.literal('evenly'),
    people: personList
      .optional()
      .describe('Who shares this bill; "me" is the user. Default: everyone.'),
  }),
  z.strictObject({
    id: billId,
    method: z.literal('amounts'),
    amounts: z
      .array(
        z.strictObject({
          person: z.string().trim().min(1).max(120),
          amount: z.number().nonnegative(),
        }),
      )
      .min(1)
      .max(21)
      .describe(
        'Each person\'s part; together exactly the bill. "me" is the user; leave "me" out and the user pays the rest.',
      ),
  }),
  z.strictObject({
    id: billId,
    method: z.literal('items'),
    items: z
      .array(
        z.strictObject({
          label: z.string().trim().min(1).max(120),
          amount: z.number().positive(),
          people: personList,
        }),
      )
      .min(1)
      .max(50)
      .describe(
        'What each person had, at its real price; every item, so they add up to about the bill. Tax, service and rounding are spread by what each had. For a bill with a receipt Moni has read, use method receipt instead.',
      ),
  }),
  z.strictObject({
    id: billId,
    method: z.literal('receipt'),
    lines: z
      .array(z.strictObject({ line: z.number().int().min(1), people: personList }))
      .max(60)
      .describe(
        'Who had which receipt line, by its number from get_receipt. Lines left out go to people below.',
      ),
    people: personList
      .optional()
      .describe(
        'Who pays the lines left out; set ["me"] when the user says the rest is theirs. Default: everyone.',
      ),
  }),
]);

export const getReceipt = defineTool({
  name: 'get_receipt',
  description:
    'Reads a bill\'s receipt: every line with its number, quantity and price, plus tax, service charge and discount. Give the bill\'s id, or a filter that finds it such as {"merchant":"Jumbo","period":"yesterday"}. Use it before splitting a bill by what each person had, then pass draft_split the line numbers with method receipt.',
  label: 'Reading the receipt',
  kind: 'read',
  input: z.strictObject({
    id: z.string().optional().describe('The bill id, from search_transactions.'),
    filter: z
      .strictObject({
        merchant: rowFilterFields.merchant,
        ...rangeFields,
        currency: rowFilterFields.currency,
      })
      .optional()
      .describe('Instead of id: finds the one bill with a receipt that matches.'),
  }),
  run(ctx, { id, filter }) {
    const ledger = agentLedger(ctx);
    let tx: FinanceTransaction | undefined;
    if (id) {
      tx = ctx.projection.transactionsById[id];
      if (!tx || tx.userId !== ctx.userId) return { result: { error: 'no such transaction' } };
    } else if (filter) {
      const found = selectRowsAnyCurrency(
        ledger,
        filter,
        resolveRange(filter, ledger.today),
        'expense',
      ).filter((row) => receiptDetails(row));
      if (!found.length)
        return { result: { error: 'no bill with a receipt Moni has read matches that filter' } };
      if (found.length > 1)
        return {
          result: {
            error: `${found.length} bills with a receipt match; call again with one id`,
            bills: found.slice(0, 5).map((row) => billView(ledger, row)),
          },
        };
      tx = found[0]!;
    } else {
      return { result: { error: 'give the bill id or a filter' } };
    }
    const details = receiptDetails(tx);
    if (!details)
      return {
        result: {
          error: 'this bill has no receipt Moni has read; the user can add one on its page',
        },
      };
    const m = (minor: number | null | undefined) =>
      minor == null ? undefined : money(minor, tx.currency);
    const mismatch = receiptMismatch(tx);
    return {
      result: {
        bill: billView(ledger, tx),
        lines: details.lines.map((line, i) => ({
          line: i + 1,
          name: line.name,
          ...(line.quantity && line.quantity !== 1 ? { quantity: line.quantity } : {}),
          amount: m(line.amountMinor),
        })),
        tax: m(details.taxMinor),
        serviceCharge: m(details.serviceChargeMinor),
        discount: m(details.discountMinor),
        paid: m(Number(tx.amountMinor)),
        ...(mismatch ? { receiptTotal: m(mismatch.receiptTotalMinor) } : {}),
      },
    };
  },
});

export const draftSplit = defineTool({
  name: 'draft_split',
  description: `Drafts splitting paid expenses with other people, by bill ids or a filter that finds them, such as {"period":"today"} or {"merchant":"Jumbo","period":"yesterday"}, so no search is needed first. Every bill is split evenly among the user and people unless shares says otherwise, with at most one share per bill. Bills in several currencies give one draft per currency in the same call. Needs the other people's names: when the user has not given them, ask before calling. Returns what each person owes. ${CONFIRM}`,
  label: 'Working out the split',
  kind: 'draft',
  input: z.strictObject({
    ...rowsFields,
    people: personList.describe(
      'The other people by name, never the user: "me" is the user. When the user does not name them ("my 2 friends"), ask for their names first; never make up names such as "Friend 1".',
    ),
    shares: z
      .array(billShareSchema)
      .max(MAX_ROWS)
      .optional()
      .describe('Per bill, when it is not split evenly among everyone.'),
  }),
  run(ctx, { ids, filter, people: names, shares = [] }) {
    const ledger = agentLedger(ctx);
    const shareIds = shares.flatMap((share) => (share.id ? [share.id] : []));
    const bills = pickSpending(ledger, ids ?? (filter ? undefined : shareIds), filter);
    if ('error' in bills) return { result: bills };
    const split = bills.find((bill) => bill.splitId);
    if (split)
      return {
        result: {
          error: `${ledger.merchantOf(split)} is already split; the user changes that split on its page`,
        },
      };
    if (bills.length > MAX_ROWS)
      return {
        result: { error: `${bills.length} bills match; split at most ${MAX_ROWS} at once` },
      };
    const who = splitPeople(names);
    if ('error' in who) return { result: who };

    const byId = new Map(bills.map((bill) => [bill.id, bill]));
    const only = bills.length === 1 ? bills[0]!.id : null;
    const stray = shares.find((share) => !byId.has(share.id ?? only ?? ''));
    if (stray)
      return {
        result: {
          error: stray.id
            ? `shares names ${stray.id}, which is not one of the bills`
            : 'the split has several bills; give each share the id of its bill',
        },
      };
    const twice = bills.find(
      (bill) => shares.filter((share) => (share.id ?? only) === bill.id).length > 1,
    );
    if (twice)
      return {
        result: { error: `${ledger.merchantOf(twice)} has two shares; give each bill one` },
      };

    const views = [];
    const drafts: AgentDraft[] = [];
    for (const [currency, these] of byCurrency(bills)) {
      const sources: SplitSource[] = [];
      for (const bill of these) {
        const source = sourceFor(
          ledger,
          bill,
          shares.find((share) => (share.id ?? only) === bill.id),
          who,
        );
        if ('error' in source) return { result: source };
        sources.push(source);
      }
      const definition: SplitDefinition = { currency, people: who.people, sources };
      const plan = planSplit(
        definition,
        Object.fromEntries(these.map((bill) => [bill.id, Number(bill.amountMinor)])),
      );
      if (isSplitRefusal(plan)) return { result: { error: plan.error } };
      if (!splitDefinitionSchema.safeParse(definition).success)
        return { result: { error: 'these bills cannot be split' } };
      const name = (key: string) => who.people.find((p) => p.key === key)!.name;
      const othersMinor = Object.entries(plan.totals)
        .filter(([key]) => key !== ME)
        .reduce((sum, [, v]) => sum + v, 0);
      views.push({
        currency,
        bills: these.map((bill, i) => {
          const source = sources[i]!;
          if (source.method !== 'items') return billView(ledger, bill);
          const receipt = receiptDetails(bill) !== null;
          return {
            ...billView(ledger, bill),
            lines: source.items.map((item, n) => ({
              ...(receipt ? { line: n + 1 } : {}),
              name: item.label,
              amount: money(item.amountMinor, currency),
              paidBy: item.people.map(name),
            })),
          };
        }),
        billsTotal: money(sumMinor(these), currency),
        perPerson: who.people.map((p) => ({
          name: p.name,
          share: money(plan.totals[p.key] ?? 0, currency),
        })),
        myShare: money(plan.myShareMinor, currency),
        othersOweMe: money(othersMinor, currency),
      });
      drafts.push({ kind: 'split', definition });
    }
    if (views.length === 1) return { result: { ...views[0], note: CONFIRM }, drafts };
    return {
      result: {
        drafts: views.length,
        note: `Made ${views.length} drafts, one per currency (${views.map((v) => v.currency).join(', ')}): the user confirms each card, and amounts in different currencies are never added together. ${CONFIRM}`,
        splits: views,
      },
      drafts,
    };
  },
});

type SplitPeople = {
  people: SplitPerson[];
  keyOf(name: string): string | null;
  keysOf(names: readonly string[]): string[] | { error: string };
};

/** The user and the named people with their keys, or why the names can't be used. */
function splitPeople(names: readonly string[]): SplitPeople | { error: string } {
  const placeholder = names.find((name) => PLACEHOLDER.test(name.trim()));
  if (placeholder) return { error: `${placeholder} is not a name: ask the user for their names` };
  const people: SplitPerson[] = [{ key: ME, name: 'Me' }];
  const keyByName = new Map<string, string>();
  for (const name of names) {
    if (ME_NAMES.has(sameName(name))) continue;
    const known = keyByName.get(sameName(name));
    if (known)
      return {
        error: `${people.find((p) => p.key === known)!.name} is named twice; give each person once`,
      };
    const key = personKey(name, new Set(people.map((p) => p.key)));
    if (people.some((p) => p.key === key))
      return { error: `${name} and another name are too alike; give a fuller name` };
    keyByName.set(sameName(name), key);
    people.push({ key, name });
  }
  if (people.length < 2) return { error: 'name at least one other person' };
  const keyOf = (name: string): string | null =>
    ME_NAMES.has(sameName(name)) ? ME : (keyByName.get(sameName(name)) ?? null);
  const keysOf = (list: readonly string[]): string[] | { error: string } => {
    const keys: string[] = [];
    for (const name of list) {
      const key = keyOf(name);
      if (!key) return { error: `${name} is not in people` };
      if (!keys.includes(key)) keys.push(key);
    }
    return keys;
  };
  return { people, keyOf, keysOf };
}

/** Typed items must cover at least this share of the bill; the rest is tax, service and tip. */
const ITEMS_MIN_SHARE = 0.7;

/** How one bill is split, from its share or evenly among everyone. */
function sourceFor(
  ledger: AgentLedger,
  bill: FinanceTransaction,
  share: z.infer<typeof billShareSchema> | undefined,
  { people, keyOf, keysOf }: SplitPeople,
): SplitSource | { error: string } {
  const currency = bill.currency;
  const totalMinor = Number(bill.amountMinor);
  const everyone = people.map((p) => p.key);
  if (!share || share.method === 'evenly') {
    const keys = share?.people ? keysOf(share.people) : everyone;
    if ('error' in keys) return keys;
    return { transactionId: bill.id, method: 'evenly', people: keys };
  }
  if (share.method === 'amounts') {
    const amounts: Record<string, number> = {};
    for (const { person, amount } of share.amounts) {
      const key = keyOf(person);
      if (!key) return { error: `${person} is not in people` };
      amounts[key] = (amounts[key] ?? 0) + Math.round(amount * 100);
    }
    let given = Object.values(amounts).reduce((sum, v) => sum + v, 0);
    if (!(ME in amounts) && given < totalMinor) {
      amounts[ME] = totalMinor - given;
      given = totalMinor;
    }
    if (given !== totalMinor)
      return {
        error: `the amounts for ${ledger.merchantOf(bill)} add up to ${money(given, currency)}, the bill is ${money(totalMinor, currency)}: ask the user for the right amounts, never pick them yourself`,
      };
    return { transactionId: bill.id, method: 'amounts', amounts };
  }
  const details = receiptDetails(bill);
  if (share.method === 'receipt') {
    if (!details) return { error: `${ledger.merchantOf(bill)} has no receipt Moni has read` };
    const rest = share.people ? keysOf(share.people) : everyone;
    if ('error' in rest) return rest;
    const { items, extrasMinor } = itemsFromReceipt(details, totalMinor);
    const assigned = new Map<number, string[]>();
    for (const { line, people: who } of share.lines) {
      if (line > items.length) return { error: `the receipt has no line ${line}` };
      const keys = keysOf(who);
      if ('error' in keys) return keys;
      assigned.set(line, keys);
    }
    return {
      transactionId: bill.id,
      method: 'items',
      items: items.map((item, i) => ({ ...item, people: assigned.get(i + 1) ?? rest })),
      extrasMinor,
    };
  }
  if (details?.lines.length)
    return {
      error: `${ledger.merchantOf(bill)} has a receipt Moni has read: use method receipt with the line numbers from get_receipt`,
    };
  const items = [];
  for (const item of share.items) {
    const keys = keysOf(item.people);
    if ('error' in keys) return keys;
    items.push({ label: item.label, amountMinor: Math.round(item.amount * 100), people: keys });
  }
  const itemsMinor = items.reduce((sum, item) => sum + item.amountMinor, 0);
  if (itemsMinor > totalMinor)
    return {
      error: `the items for ${ledger.merchantOf(bill)} add up to ${money(itemsMinor, currency)}, the bill is ${money(totalMinor, currency)}`,
    };
  if (itemsMinor < totalMinor * ITEMS_MIN_SHARE)
    return {
      error: `the items for ${ledger.merchantOf(bill)} add up to ${money(itemsMinor, currency)} of the ${money(totalMinor, currency)} bill: give every item at its real price, or split it evenly or by amounts`,
    };
  return { transactionId: bill.id, method: 'items', items, extrasMinor: totalMinor - itemsMinor };
}
