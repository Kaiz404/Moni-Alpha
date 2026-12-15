import {
  budgetNote,
  type BudgetNote,
  type CategorySpend,
  type FinanceCategory,
  type MoneyMonth,
  currencySymbol,
  parseTypedAmount,
  type SpendByMonth,
} from '@repo/core';
import { minorToNumber, PLAN_LIMIT_MINOR, type MinorAmount } from '@repo/types';

/** One line of the Budgets table and the category pane: this month against its budget and its past. */
export type BudgetLine = {
  categoryId: string;
  name: string;
  icon: string | null;
  color: string | null;
  spentMinor: MinorAmount;
  budgetMinor: MinorAmount | null;
  note: BudgetNote;
  lastMonthMinor: MinorAmount;
  /** Spend per month, oldest first, ending with this month. */
  months: MinorAmount[];
};

type BudgetTable = {
  /** Every category budgeted or spent in, most spent first, budgeted or not. */
  lines: BudgetLine[];
  /** The month's budget: the user's monthly total, else the sum of category budgets. */
  budgetMinor: MinorAmount | null;
  /** The category budgets added up ("RM1,300 of it in categories"). */
  inCategoriesMinor: MinorAmount;
  spentMinor: MinorAmount;
  lastMonthMinor: MinorAmount;
};

const lastMonth = (months: readonly MinorAmount[]) => months.at(-2) ?? (0 as MinorAmount);

function line(spend: CategorySpend, month: MoneyMonth, history: SpendByMonth): BudgetLine {
  const months = history.byCategory.get(spend.categoryId) ?? history.months.map(() => 0 as MinorAmount);
  return {
    categoryId: spend.categoryId,
    name: spend.name,
    icon: spend.icon,
    color: spend.color,
    spentMinor: spend.spentMinor,
    budgetMinor: spend.budgetMinor,
    note: budgetNote(spend.spentMinor, spend.budgetMinor, month.currency),
    lastMonthMinor: lastMonth(months),
    months,
  };
}

/**
 * The Budgets table from the money month and the months before it. `everyCategory` lists the
 * categories with neither budget nor spending too, for when the user sets budgets from scratch.
 */
export function budgetTable(
  month: MoneyMonth,
  history: SpendByMonth,
  everyCategory: readonly FinanceCategory[] | null = null,
): BudgetTable {
  const shown = new Set([...month.budgeted, ...month.unbudgeted].map((spend) => spend.categoryId));
  const quiet: CategorySpend[] = (everyCategory ?? [])
    .filter((category) => !shown.has(category.id) && !category.hidden)
    .map((category) => ({
      categoryId: category.id,
      name: category.name,
      icon: category.icon,
      color: category.color,
      spentMinor: 0 as MinorAmount,
      budgetMinor: null,
    }));
  return {
    lines: [...month.budgeted, ...month.unbudgeted, ...quiet]
      .map((spend) => line(spend, month, history))
      .sort((a, b) => b.spentMinor - a.spentMinor || a.name.localeCompare(b.name)),
    budgetMinor: month.budgetMinor,
    inCategoriesMinor: month.budgeted.reduce((sum, spend) => sum + Number(spend.budgetMinor ?? 0), 0) as MinorAmount,
    spentMinor: month.spentMinor,
    lastMonthMinor: lastMonth(history.totals),
  };
}

/**
 * A budget typed into a cell, in whole units as the board edits it: "RM1,200" and "1200.90" read
 * 1200. Empty or zero clears the budget (null); anything else unreadable is undefined.
 */
export function parseBudgetDraft(text: string, currency: string): MinorAmount | null | undefined {
  const symbol = currencySymbol(currency).toLowerCase();
  const bare = text.trim().toLowerCase().startsWith(symbol) ? text.trim().slice(symbol.length) : text;
  if (/[^\d\s.,]/.test(bare)) return undefined;
  if (!/\d/.test(bare)) return null;
  const minor = parseTypedAmount(bare, currency, { allowZero: true, max: PLAN_LIMIT_MINOR });
  if (minor === null) return undefined;
  const whole = Math.trunc(minor / 100) * 100;
  return whole === 0 ? null : (whole as MinorAmount);
}

/** The pane's chart: a rounded top for the y axis that leaves room above the tallest bar and the budget. */
export function chartTop(values: readonly number[], budgetMinor: number | null): number {
  const most = minorToNumber(Math.max(0, ...values, budgetMinor ?? 0));
  if (most === 0) return 10_000;
  const step = most <= 200 ? 20 : most <= 600 ? 50 : most <= 2000 ? 100 : 500;
  return Math.ceil((most * 1.18) / step) * step * 100;
}
