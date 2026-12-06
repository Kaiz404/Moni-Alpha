import { formatMoney, isSplitRefusal, merchantName, planSplit, receiptDetails, type FinanceTransaction } from '@repo/core';
import { ME, type MerchantAlias, type SplitDefinition, type SplitShares } from '@repo/types';

type Aliases = readonly Pick<MerchantAlias, 'rawKey' | 'displayName'>[];

export type SplitBill = {
  id: string;
  name: string;
  amountMinor: number;
  categoryId: string | null;
  /** Moni has read its receipt lines. */
  receipt: boolean;
};

export type SplitCardPerson = {
  key: string;
  name: string;
  amountMinor: number;
  /** Their amount on the draft this one replaced, when it differs. */
  beforeMinor: number | null;
  /** What they had: item labels for one bill split by items, bill names across several bills. */
  had: string;
};

export type SplitCardView = {
  title: string;
  currency: string;
  totalMinor: number;
  bills: SplitBill[];
  /** Me first. Others with nothing to pay are left out. */
  people: SplitCardPerson[];
  /** Several bills: each bill's part per person, in `people` order; null where they had no part. */
  grid: { bill: SplitBill; shares: (number | null)[] }[] | null;
  /** Some bill spreads tax, service or rounding by what each had. */
  extras: boolean;
};

export function billName(tx: FinanceTransaction, aliases: Aliases): string {
  return merchantName(tx.merchant, aliases) ?? tx.description ?? 'No merchant';
}

export function splitBill(tx: FinanceTransaction, aliases: Aliases): SplitBill {
  return {
    id: tx.id,
    name: billName(tx, aliases),
    amountMinor: Number(tx.amountMinor),
    categoryId: tx.categoryId,
    receipt: receiptDetails(tx) !== null,
  };
}

/** The split every bill is in, when they are all in the same one: the card is Recorded with it. */
export function recordedSplitId(bills: readonly (Pick<FinanceTransaction, 'splitId'> | undefined)[]): string | null {
  const splitId = bills[0]?.splitId ?? null;
  return splitId && bills.every((bill) => bill?.splitId === splitId) ? splitId : null;
}

/** Each person's total under `definition`, or null when a bill is gone or the split no longer adds up. */
export function splitTotals(
  definition: SplitDefinition,
  transactionsById: Readonly<Record<string, FinanceTransaction | undefined>>,
): SplitShares | null {
  const totals: Record<string, number> = {};
  for (const source of definition.sources) {
    const tx = transactionsById[source.transactionId];
    if (!tx) return null;
    totals[tx.id] = Number(tx.amountMinor);
  }
  const plan = planSplit(definition, totals);
  return isSplitRefusal(plan) ? null : plan.totals;
}

/** The split card as the chat draws it (B2, C3), or null when a bill is gone or it no longer adds up. */
export function splitCardView(
  definition: SplitDefinition,
  transactionsById: Readonly<Record<string, FinanceTransaction | undefined>>,
  aliases: Aliases,
  before?: SplitShares,
): SplitCardView | null {
  const bills: SplitBill[] = [];
  for (const source of definition.sources) {
    const tx = transactionsById[source.transactionId];
    if (!tx) return null;
    bills.push(splitBill(tx, aliases));
  }
  const plan = planSplit(
    definition,
    Object.fromEntries(bills.map((bill) => [bill.id, bill.amountMinor])),
  );
  if (isSplitRefusal(plan)) return null;

  const people = definition.people.filter(
    (person) => person.key === ME || (plan.totals[person.key] ?? 0) > 0,
  );
  const single = definition.sources.length === 1 ? definition.sources[0]! : null;
  const had = (key: string): string => {
    if (!single) {
      return plan.perSource
        .filter((part) => (part.shares[key] ?? 0) > 0)
        .map((part) => bills.find((bill) => bill.id === part.transactionId)!.name)
        .join(', ');
    }
    if (single.method !== 'items') return '';
    return single.items
      .filter((item) => item.people.includes(key))
      .map((item) => item.label)
      .join(', ');
  };

  return {
    title: bills.length === 1 ? bills[0]!.name : `${bills.length} bills`,
    currency: definition.currency,
    totalMinor: bills.reduce((sum, bill) => sum + bill.amountMinor, 0),
    bills,
    people: people.map((person) => {
      const amountMinor = plan.totals[person.key] ?? 0;
      const was = before?.[person.key];
      return {
        key: person.key,
        name: person.name,
        amountMinor,
        beforeMinor: was !== undefined && was !== amountMinor ? was : null,
        had: had(person.key),
      };
    }),
    grid: single
      ? null
      : plan.perSource.map((part, index) => ({
          bill: bills[index]!,
          shares: people.map((person) => {
            const share = part.shares[person.key] ?? 0;
            return share > 0 ? share : null;
          }),
        })),
    extras: definition.sources.some((source) => source.method === 'items' && source.extrasMinor !== 0),
  };
}

function nameList(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** B5's line once recorded: where your share counts, and who is now in Debts. */
export function recordedLine(view: SplitCardView, categoryName: string | null): string {
  const me = view.people.find((person) => person.key === ME);
  const mine = formatMoney(me?.amountMinor ?? 0, view.currency);
  const owe = view.people.filter((person) => person.key !== ME).map((person) => person.name);
  const counts = categoryName ? `${categoryName} now counts your ${mine}.` : `Your share of ${mine} now counts.`;
  if (!owe.length) return counts;
  return `${counts} ${nameList(owe)} ${owe.length === 1 ? 'is' : 'are'} in Debts.`;
}

/** The line the model reads for the bills attached to a message. */
export function billsLine(
  ids: readonly string[],
  transactionsById: Readonly<Record<string, FinanceTransaction | undefined>>,
  aliases: Aliases,
): string | null {
  const parts = ids.flatMap((id) => {
    const tx = transactionsById[id];
    return tx ? [`${id} (${billName(tx, aliases)}, ${formatMoney(Number(tx.amountMinor), tx.currency)})`] : [];
  });
  return parts.length ? `Bills: ${parts.join(', ')}` : null;
}
