import { describe, expect, it } from 'vitest';
import type { CurrencyCode, MinorAmount } from '@repo/types';

import {
  budgetAnswers,
  budgetAverageLine,
  budgetPickChips,
  budgetReply,
  budgetRequestText,
  budgetTargets,
  type BudgetAsk,
} from '../budget-ask';
import { createCalendar } from '../../calendar';
import type { FinanceBudget, FinanceCategory, FinanceTransaction } from '../../read-model/types';

const KL = createCalendar('Asia/Kuala_Lumpur');
const MYR = 'MYR' as CurrencyCode;
const context = { month: '2026-12', currency: MYR, calendar: KL } as const;

function category(id: string, name: string): FinanceCategory {
  return { id, name } as FinanceCategory;
}

function spend(when: string, minor: number, categoryId: string): FinanceTransaction {
  return {
    categoryId,
    amountMinor: minor as MinorAmount,
    currency: MYR,
    type: 'expense',
    analysisExcluded: false,
    debtActivityId: null,
    transferToWalletId: null,
    balanceCorrection: false,
    transactionDate: when,
  } as FinanceTransaction;
}

function only(categories: FinanceCategory[]) {
  return { categories, budgets: [], transactions: [] };
}

const food = { kind: 'category', id: 'food', name: 'Food & Dining' } as const;
const ask: BudgetAsk = {
  target: food,
  questions: [
    { text: 'How often do you eat out?', choices: ['Most days', 'Rarely'] },
    { text: 'Any big meals coming up?', choices: [] },
  ],
  answers: [],
};

describe('suggest a budget in Moni chat', () => {
  it('offers the monthly total, then each category', () => {
    expect(budgetTargets(only([category('food', 'Food & Dining')]), context)).toEqual([{ kind: 'total' }, food]);
  });

  it('puts the categories with spending first, the most spent first, then those with a budget', () => {
    const ledger = {
      categories: ['gifts', 'food', 'pets', 'transport', 'health'].map((id) => category(id, id)),
      budgets: [{ categoryId: 'health', currency: MYR } as FinanceBudget],
      transactions: [
        spend('2026-12-01T12:00:00+08:00', 2000, 'transport'),
        spend('2026-10-03T12:00:00+08:00', 9000, 'food'),
        spend('2026-08-03T12:00:00+08:00', 50000, 'gifts'),
      ],
    };
    expect(budgetTargets(ledger, context).map((target) => (target.kind === 'total' ? 'total' : target.id))).toEqual([
      'total',
      'food',
      'transport',
      'health',
      'gifts',
      'pets',
    ]);
  });

  it('shows Monthly total and five categories as chips, however many categories there are', () => {
    const many = Array.from({ length: 23 }, (_, index) => category(`c${index}`, `Category ${index}`));
    const chips = budgetPickChips(budgetTargets(only(many), context));
    expect(chips.map((target) => (target.kind === 'total' ? 'Monthly total' : target.name))).toEqual([
      'Monthly total',
      'Category 0',
      'Category 1',
      'Category 2',
      'Category 3',
      'Category 4',
    ]);
  });

  it('says the request in the user words', () => {
    expect(budgetRequestText(null)).toBe('Suggest a budget');
    expect(budgetRequestText({ kind: 'total' })).toBe('Suggest a monthly total');
    expect(budgetRequestText(food)).toBe('Suggest a budget for Food & Dining');
  });

  it('matches a typed pick by name, ignoring case, and asks again for anything else', () => {
    const pick = { kind: 'pick', targets: budgetTargets(only([category('food', 'Food & Dining')]), context) } as const;
    expect(budgetReply(pick, ' monthly TOTAL ')).toEqual({ kind: 'ask', target: { kind: 'total' } });
    expect(budgetReply(pick, 'Food & Dining')).toEqual({ kind: 'ask', target: food });
    expect(budgetReply(pick, 'groceries please')).toEqual({ kind: 'repick' });
  });

  it('asks the next question, then suggests once every question has an answer, typed or tapped', () => {
    const first = budgetReply({ kind: 'question', ask }, 'Most days');
    expect(first).toEqual({
      kind: 'next',
      ask: { ...ask, answers: ['Most days'] },
      question: { text: 'Any big meals coming up?', choices: [] },
    });
    const second = budgetReply({ kind: 'question', ask: { ...ask, answers: ['Most days'] } }, 'a wedding in December');
    expect(second).toEqual({ kind: 'suggest', ask: { ...ask, answers: ['Most days', 'a wedding in December'] } });
    expect(budgetAnswers({ ...ask, answers: ['Most days', 'a wedding in December'] })).toEqual([
      { question: 'How often do you eat out?', answer: 'Most days' },
      { question: 'Any big meals coming up?', answer: 'a wedding in December' },
    ]);
  });

  it('keeps a typed answer within the 200 characters the gateway takes', () => {
    const long = budgetReply({ kind: 'question', ask }, 'x'.repeat(250));
    expect(long.kind === 'next' && long.ask.answers[0]!.length).toBe(200);
  });

  it('averages the months the suggestion starts from', () => {
    expect(budgetAverageLine([{ spentMinor: 40000 }, { spentMinor: 50000 }], 'MYR')).toBe('You averaged RM450.00 over 2 months');
    expect(budgetAverageLine([{ spentMinor: 12000 }], 'MYR')).toBe('You averaged RM120.00 over 1 month');
    expect(budgetAverageLine([], 'MYR')).toBeNull();
  });
});
