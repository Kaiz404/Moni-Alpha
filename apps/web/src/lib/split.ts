import { amountsLeft, formatMoney, holdersOf, type BillDraft, type SplitDraft } from '@repo/core';
import type { SplitPerson } from '@repo/types';

/** "Evenly, 3 people", "Evenly, Me and Ben", "Amounts", "By item": a bill's row in a split of several. */
export function methodLine(bill: BillDraft, draft: SplitDraft): string {
  if (bill.method === 'amounts') return 'Amounts';
  if (bill.method === 'items') return 'By item';
  if (!bill.evenly) return `Evenly, ${draft.people.length} people`;
  const keys = holdersOf(bill.evenly, draft);
  const names = draft.people.filter((person) => keys.includes(person.key)).map((person) => person.name);
  return names.length === 1 ? `All on ${names[0]}` : `Evenly, ${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** The pinned bar's words for the state the split is in. */
export function recordBlocker(draft: SplitDraft): string | null {
  if (draft.people.length < 2) return 'Add who was there';
  for (const bill of draft.bills) {
    if (bill.method === 'items' && !bill.items?.length) return 'Add the items';
    const left = amountsLeft(bill);
    if (bill.method === 'amounts' && left !== 0) return `${formatMoney(Math.abs(left), draft.currency)} ${left > 0 ? 'left to split' : 'too much'}`;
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

/**
 * Which person each of a split's debts is for, by debt id. A split stores its people, not their debt ids,
 * so each debt goes to someone owing with its name, one debt a person, and a debt renamed on Debts to
 * whoever owing is left, in order.
 */
export function personByDebt(owing: readonly SplitPerson[], debts: readonly { id: string; counterpartyName: string }[]): Map<string, string> {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const pairs = new Map<string, string>();
  const left = [...owing];
  const take = (debtId: string, index: number) => pairs.set(debtId, left.splice(index, 1)[0]!.key);
  for (const debt of debts) {
    const index = left.findIndex((person) => same(person.name, debt.counterpartyName));
    if (index !== -1) take(debt.id, index);
  }
  for (const debt of debts) if (!pairs.has(debt.id) && left.length) take(debt.id, 0);
  return pairs;
}
