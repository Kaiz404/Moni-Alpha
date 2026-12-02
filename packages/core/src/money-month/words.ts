/**
 * The money month's sentences. The numbers come from `buildMoneyMonth` (D1); each screen words
 * the edges its own way, and these are the only copies:
 *
 * - Budget (`budgetLine`, `leftSentence`) names bills and debts: "RM443 left for 18 days after
 *   bills and RM40 to Mei". Over budget it keeps what was set aside: "RM20 over after bills and RM40 to Mei".
 * - New transaction (`leftLine`) names nothing: "RM443 left for 18 days", or "RM20 over".
 *
 * No line says safe to spend a day (owner, 3 Dec 2026).
 */
import type { MinorAmount } from '@repo/types';

import { formatMoney } from '../glossary';
import type { DebtDue, LeftThisMonth, MoneyMonth } from './month';

/** "RM40 to Mei", or "RM60 to 2 people". */
export function debtPhrase(debtsDue: readonly DebtDue[], currency: string): string | null {
  if (!debtsDue.length) return null;
  const total = debtsDue.reduce((sum, debt) => sum + Number(debt.amountMinor), 0);
  const amount = formatMoney(total, currency, { whole: true });
  return debtsDue.length === 1
    ? `${amount} to ${debtsDue[0]!.name}`
    : `${amount} to ${debtsDue.length} people`;
}

/** "RM443 left for 18 days", or "RM20 over". */
export function leftLine(left: LeftThisMonth, currency: string): string {
  const whole = (minor: number) => formatMoney(minor, currency, { whole: true });
  if (left.leftMinor < 0) return `${whole(-left.leftMinor)} over`;
  return `${whole(left.leftMinor)} left for ${left.daysLeft} ${left.daysLeft === 1 ? 'day' : 'days'}`;
}

/** "after bills and RM40 to Mei", or null when nothing is set aside. */
export function setAsideLabel(left: LeftThisMonth, currency: string): string | null {
  const parts: string[] = [];
  if (left.billsMinor > 0) parts.push('bills');
  const debts = debtPhrase(left.debtsDue, currency);
  if (debts) parts.push(debts);
  return parts.length ? `after ${parts.join(' and ')}` : null;
}

/** The line under "Spent in October": what is left and after what. */
export function leftSentence(
  month: Pick<MoneyMonth, 'budgetMinor' | 'spentMinor' | 'currency' | 'left'>,
): string | null {
  const { budgetMinor, spentMinor, currency, left } = month;
  if (budgetMinor === null) return null;
  const whole = (value: number) => formatMoney(value, currency, { whole: true });
  if (!left) {
    const under = budgetMinor - spentMinor;
    return under >= 0
      ? `${whole(under)} under the ${whole(budgetMinor)} budget`
      : `${whole(-under)} over the ${whole(budgetMinor)} budget`;
  }
  const after = setAsideLabel(left, currency);
  if (left.leftMinor < 0)
    return [`${whole(-left.leftMinor)} over`, after].filter(Boolean).join(' ');
  const days = left.daysLeft === 1 ? '1 day' : `${left.daysLeft} days`;
  return [`${whole(left.leftMinor)} left for ${days}`, after].filter(Boolean).join(' ');
}

export type BudgetNote = {
  label: string;
  /** `near` is 75% or more of the budget; `quiet` is a category with nothing spent and no budget. */
  tone: 'plain' | 'near' | 'over' | 'quiet';
  /** Spent ÷ budget clamped to 1, or null when there is no budget to draw a bar for. */
  ratio: number | null;
};

const NEAR_LIMIT = 0.75;

/** The one progress label from tokens.md: "RM100 left", "RM20 over", else what was spent. */
export function budgetNote(
  spentMinor: MinorAmount,
  budgetMinor: MinorAmount | null,
  currency: string,
): BudgetNote {
  if (budgetMinor == null || budgetMinor <= 0) {
    return spentMinor > 0
      ? { label: `${formatMoney(spentMinor, currency)} spent`, tone: 'plain', ratio: null }
      : { label: 'Nothing yet', tone: 'quiet', ratio: null };
  }
  const left = budgetMinor - spentMinor;
  if (left < 0) {
    return {
      label: `${formatMoney(-left, currency, { whole: true })} over`,
      tone: 'over',
      ratio: 1,
    };
  }
  const ratio = spentMinor / budgetMinor;
  return {
    label: `${formatMoney(left, currency, { whole: true })} left`,
    tone: ratio >= NEAR_LIMIT ? 'near' : 'plain',
    ratio,
  };
}
