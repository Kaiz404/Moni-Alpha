import { describe, expect, it } from 'vitest';

import { createCalendar } from '../../../calendar';
import { tx, kl, DAY_MS } from '../../__tests__/synthetic-ledger';
import { MYR, wallet } from '../../__tests__/chat-rows';
import { periodRange } from '../ledger';
import { agentTool } from '../tools';
import type { ToolContext, ToolOutput } from '../types';
import {
  CTX,
  FOOD,
  fromFacts,
  GROCERIES,
  id,
  PROJECTION,
  projectionOf,
  row,
  TRANSACTIONS,
  TRANSPORT,
  USER,
} from './fixture';

function call(name: string, input: unknown, ctx: ToolContext = CTX): ToolOutput {
  const tool = agentTool(name)!;
  return tool.run(ctx, tool.input.parse(input));
}

describe('get_context', () => {
  it('gives today, wallets with balances and category ids', () => {
    expect(call('get_context', {}).result).toEqual({
      today: '2026-12-06',
      weekday: 'Sun',
      timeZone: 'Asia/Kuala_Lumpur',
      mainCurrency: 'MYR',
      currencies: ['MYR', 'SGD'],
      monthlyBudget: 'RM1,500.00',
      wallets: [
        { id: 'maybank', name: 'Maybank', type: 'bank', currency: 'MYR', balance: 'RM6,358.20' },
        { id: 'tng', name: 'Touch n Go', type: 'ewallet', currency: 'MYR', balance: 'RM60.50' },
        { id: 'dbs', name: 'DBS', type: 'bank', currency: 'SGD', balance: 'S$421.60' },
      ],
      categories: [
        { id: 'c-bills', name: 'Bills & Utilities', type: 'expense' },
        { id: 'c-food', name: 'Food & Dining', type: 'expense' },
        { id: 'c-groceries', name: 'Groceries', type: 'expense' },
        { id: 'c-transport', name: 'Transportation', type: 'expense' },
        { id: 'c-salary', name: 'Salary', type: 'income' },
      ],
    });
  });
});

describe('aggregate_transactions', () => {
  it('totals this month by category, leaving the loan to Ben out, and names the other currency', () => {
    expect(
      call('aggregate_transactions', { filter: { period: 'this_month' }, groupBy: ['category'] })
        .result,
    ).toEqual({
      currency: 'MYR',
      range: '2026-12-01 to 2026-12-06',
      type: 'expense',
      total: 'RM190.70',
      count: 5,
      average: 'RM38.14',
      groupBy: ['category'],
      groups: [
        { label: 'Groceries', total: 'RM88.80', count: 1, average: 'RM88.80', share: '47%' },
        { label: 'Food & Dining', total: 'RM81.90', count: 3, average: 'RM27.30', share: '43%' },
        { label: 'Transportation', total: 'RM20.00', count: 1, average: 'RM20.00', share: '10%' },
      ],
      alsoInOtherCurrencies: [{ currency: 'SGD', total: 'S$78.40', count: 1 }],
    });
  });

  it('keeps money in and money out apart when asked for every type', () => {
    expect(
      call('aggregate_transactions', { filter: { period: 'last_month', type: 'all' } }).result,
    ).toEqual({
      currency: 'MYR',
      range: '2026-11-01 to 2026-11-30',
      type: 'all',
      spent: {
        total: 'RM230.80',
        count: 5,
        average: 'RM46.16',
        alsoInOtherCurrencies: [],
      },
      received: {
        total: 'RM5,000.00',
        count: 1,
        average: 'RM5,000.00',
        alsoInOtherCurrencies: [],
      },
    });
  });

  it('groups by two dimensions in time order', () => {
    const { result } = call('aggregate_transactions', {
      filter: { merchant: 'grab' },
      groupBy: ['month', 'category'],
    });
    expect(result).toMatchObject({
      range: 'all time',
      total: 'RM72.00',
      count: 4,
      groups: [
        { labels: ['November 2026', 'Food & Dining'], total: 'RM25.00', share: '35%' },
        { labels: ['November 2026', 'Transportation'], total: 'RM12.00', share: '17%' },
        { labels: ['December 2026', 'Food & Dining'], total: 'RM15.00', share: '21%' },
        { labels: ['December 2026', 'Transportation'], total: 'RM20.00', share: '28%' },
      ],
    });
  });

  it('keeps the top groups and sums the rest as others', () => {
    const { result } = call('aggregate_transactions', { groupBy: ['merchant'], top: 2 });
    expect(result).toMatchObject({
      total: 'RM531.30',
      groups: [
        { label: 'Tesco', total: 'RM209.20', count: 2 },
        { label: 'Netflix', total: 'RM164.70', count: 3 },
      ],
      others: { groups: 3, total: 'RM157.40', share: '30%' },
    });
  });

  it('reads today in the user zone: noon in Kuala Lumpur is still the day before in New York', () => {
    const ny: ToolContext = { ...CTX, calendar: createCalendar('America/New_York') };
    expect(
      call('aggregate_transactions', { filter: { period: 'today' } }, ny).result,
    ).toMatchObject({
      range: '2026-12-05',
      total: 'RM65.90',
      count: 2,
    });
    expect(call('aggregate_transactions', { filter: { period: 'today' } }).result).toMatchObject({
      range: '2026-12-06',
      total: 'RM65.90',
      count: 2,
    });
  });
});

describe('compare_periods', () => {
  it('compares this month like for like with the same days last month', () => {
    expect(
      call('compare_periods', { a: { period: 'this_month' }, groupBy: 'category' }).result,
    ).toEqual({
      currency: 'MYR',
      a: { label: 'December', from: '2026-12-01', to: '2026-12-06', total: 'RM190.70', count: 5 },
      b: { label: 'Nov by now', from: '2026-11-01', to: '2026-11-06', total: 'RM12.00', count: 1 },
      difference: '+RM178.70',
      change: '+1489%',
      phrase: 'RM178.70 more than Nov by now',
      groupBy: 'category',
      groups: [
        { label: 'Groceries', a: 'RM88.80', b: 'RM0.00', difference: '+RM88.80', change: null },
        { label: 'Food & Dining', a: 'RM81.90', b: 'RM0.00', difference: '+RM81.90', change: null },
        {
          label: 'Transportation',
          a: 'RM20.00',
          b: 'RM12.00',
          difference: '+RM8.00',
          change: '+67%',
        },
      ],
    });
  });

  it('compares two named spans for one category', () => {
    const { result } = call('compare_periods', {
      filter: { categoryIds: [FOOD] },
      a: { from: '2026-12-01', to: '2026-12-06' },
      b: { from: '2026-11-15', to: '2026-11-30' },
    });
    expect(result).toMatchObject({
      a: { total: 'RM81.90', count: 3 },
      b: { total: 'RM25.00', count: 1 },
      difference: '+RM56.90',
      change: '+228%',
    });
  });
});

describe('search_transactions', () => {
  it('finds rows over an amount with their ids, totals and a cursor', () => {
    expect(
      call('search_transactions', { filter: { period: 'last_month', minAmount: 20 }, limit: 2 })
        .result,
    ).toEqual({
      currency: 'MYR',
      range: '2026-11-01 to 2026-11-30',
      found: 4,
      totals: { spent: 'RM200.30', received: 'RM5,000.00' },
      rows: [
        {
          id: id(8),
          date: '2026-11-25',
          weekday: 'Wed',
          type: 'income',
          amount: '+RM5,000.00',
          merchant: 'Acme Sdn Bhd',
          category: 'Salary',
          wallet: 'Maybank',
        },
        {
          id: id(7),
          date: '2026-11-20',
          weekday: 'Fri',
          type: 'expense',
          amount: '−RM25.00',
          merchant: 'Grab',
          category: 'Food & Dining',
          wallet: 'Maybank',
        },
      ],
      nextCursor: '2.9wml1h',
      alsoInOtherCurrencies: [],
    });
  });

  it('keeps money in and out apart in the other currencies too', () => {
    const refund = row(17, [12, 4], 1000, 'Employer SG', {
      type: 'income',
      currency: 'SGD',
      walletId: 'dbs',
    });
    const ctx: ToolContext = {
      ...CTX,
      projection: {
        ...PROJECTION,
        transactionsById: { ...PROJECTION.transactionsById, [refund.id]: refund },
      },
    };
    expect(TRANSACTIONS.some((tx) => tx.id === refund.id)).toBe(false);
    expect(
      call('search_transactions', { filter: { period: 'this_month' } }, ctx).result,
    ).toMatchObject({
      alsoInOtherCurrencies: [
        { currency: 'SGD', count: 2, spent: 'S$78.40', received: 'S$1,000.00' },
      ],
    });
  });

  it('reads this and last weekend as Saturday and Sunday, and gives each row its weekday', () => {
    expect(
      call('search_transactions', { filter: { period: 'this_weekend' } }).result,
    ).toMatchObject({
      range: '2026-12-05 to 2026-12-06',
      rows: [
        { id: id(13), date: '2026-12-06', weekday: 'Sun' },
        { id: id(14), date: '2026-12-06', weekday: 'Sun' },
      ],
    });
    expect(
      call('search_transactions', { filter: { period: 'last_weekend', includeExcluded: true } })
        .result,
    ).toMatchObject({ range: '2026-11-28 to 2026-11-29', found: 1, rows: [{ weekday: 'Sat' }] });
  });

  it('pages with a cursor only for the search that gave it', () => {
    const filter = { period: 'last_month', minAmount: 20 };
    const next = call('search_transactions', { filter, limit: 2, cursor: '2.9wml1h' }).result;
    expect(next).toMatchObject({
      found: 4,
      rows: [
        { id: id(6), merchant: 'Tesco' },
        { id: id(4), merchant: 'Netflix' },
      ],
      nextCursor: null,
    });
    const refused = {
      error:
        'this cursor is from another search: send the same filter and sort as the search that gave it, or leave cursor out to start again',
    };
    expect(
      call('search_transactions', { filter, sort: 'largest', limit: 2, cursor: '2.9wml1h' }).result,
    ).toEqual(refused);
    expect(
      call('search_transactions', { filter: { period: 'last_month' }, cursor: '2.9wml1h' }).result,
    ).toEqual(refused);
    expect(call('search_transactions', { filter, cursor: '2' }).result).toEqual(refused);
    expect(
      call('search_transactions', {
        filter: { minAmount: 20, period: 'last_month' },
        limit: 2,
        cursor: '2.9wml1h',
      }).result,
    ).toMatchObject({ rows: [{ id: id(6) }, { id: id(4) }] });
  });

  it('matches notes and receipts, and shows kept-out rows only when asked', () => {
    expect(call('search_transactions', { filter: { text: 'airport' } }).result).toMatchObject({
      found: 1,
      rows: [{ id: id(11), note: 'airport run' }],
    });
    expect(call('search_transactions', { filter: { hasReceipt: true } }).result).toMatchObject({
      found: 1,
      rows: [{ id: id(10), receipt: true }],
    });
    expect(call('search_transactions', { filter: { period: 'today' } }).result).toMatchObject({
      found: 2,
    });
    expect(
      call('search_transactions', {
        filter: { period: 'today', includeExcluded: true },
        sort: 'largest',
      }).result,
    ).toMatchObject({
      found: 3,
      rows: [{ id: id(15), keptOutOfTotals: true }, { id: id(13) }, { id: id(14) }],
    });
  });
});

describe('get_month_overview', () => {
  it('reads this month as the Budget tab does, with the budget card', () => {
    const { result, card } = call('get_month_overview', {});
    expect(result).toEqual({
      month: '2026-12',
      label: 'December 2026',
      currency: 'MYR',
      current: true,
      spent: 'RM190.70',
      budget: 'RM1,500.00',
      daysLeft: 26,
      leftAfterBillsAndDebts: 'RM1,204.40',
      perDayLeft: 'RM46.32',
      billsStillDue: 'RM54.90',
      debtsDue: [{ name: 'Raj', amount: 'RM50.00' }],
      evenPacePerDay: 'RM48.38',
      daysAtOrUnderPace: '4 of 6',
      summary: 'RM1,204.40 left for 26 days after bills and RM50.00 to Raj',
      categories: [
        { id: GROCERIES, name: 'Groceries', spent: 'RM88.80', budget: null },
        {
          id: FOOD,
          name: 'Food & Dining',
          spent: 'RM81.90',
          budget: 'RM600.00',
          left: 'RM518.10',
          used: '14%',
        },
        {
          id: TRANSPORT,
          name: 'Transportation',
          spent: 'RM20.00',
          budget: 'RM200.00',
          left: 'RM180.00',
          used: '10%',
        },
      ],
      billsDue: [{ name: 'Netflix', amount: 'RM54.90', dueDate: '2026-12-08' }],
    });
    expect(card).toEqual({
      kind: 'budget_progress',
      spent: 19070,
      budget: 150000,
      left: 120440,
      daysLeft: 26,
    });
  });

  it('reads a past month and one category, with no card', () => {
    const { result, card } = call('get_month_overview', { month: '2026-11', categoryId: FOOD });
    expect(result).toMatchObject({
      label: 'November 2026',
      current: false,
      spent: 'RM230.80',
      summary: 'RM1,269.20 under the RM1,500.00 budget',
      category: { id: FOOD, spent: 'RM43.50', budget: 'RM600.00', left: 'RM556.50', used: '7%' },
    });
    expect(card).toBeUndefined();
  });

  it('gives a category card for one category this month, and refuses a month to come', () => {
    expect(call('get_month_overview', { categoryId: FOOD }).card).toEqual({
      kind: 'category_spend',
      categoryId: FOOD,
      spent: 8190,
      budget: 60000,
    });
    expect(call('get_month_overview', { month: '2027-01' }).result).toEqual({
      error: '2027-01 has not started yet',
    });
  });
});

describe('get_debts', () => {
  it('totals each way and lists open debts, soonest due first', () => {
    expect(call('get_debts', {}).result).toEqual({
      currency: 'MYR',
      owedToMe: 'RM70.00',
      iOwe: 'RM50.00',
      net: '+RM20.00',
      found: 2,
      debts: [
        {
          id: 'd-raj',
          person: 'Raj',
          direction: 'I owe them',
          state: 'open',
          balance: 'RM50.00',
          principal: 'RM50.00',
          repaid: 'RM0.00',
          dueDate: '2026-12-20',
          due: 'In 14 days',
        },
        {
          id: 'd-ben',
          person: 'Ben',
          direction: 'they owe me',
          state: 'open',
          balance: 'RM70.00',
          principal: 'RM100.00',
          repaid: 'RM30.00',
        },
      ],
    });
  });

  it('totals only the debts it lists, after the person and direction filters', () => {
    expect(call('get_debts', { person: 'raj' }).result).toMatchObject({
      owedToMe: 'RM0.00',
      iOwe: 'RM50.00',
      net: '−RM50.00',
      found: 1,
    });
    expect(call('get_debts', { direction: 'owed_to_me' }).result).toMatchObject({
      owedToMe: 'RM70.00',
      iOwe: 'RM0.00',
      net: '+RM70.00',
      found: 1,
    });
    expect(call('get_debts', { person: 'nobody' }).result).toMatchObject({
      owedToMe: 'RM0.00',
      iOwe: 'RM0.00',
      net: 'RM0.00',
      found: 0,
    });
  });

  it('gives one person with every payment', () => {
    expect(call('get_debts', { person: 'ben' }).result).toMatchObject({
      found: 1,
      debts: [
        {
          person: 'Ben',
          activity: [
            { date: '2026-12-06', kind: 'principal', amount: 'RM100.00' },
            { date: '2026-12-06', kind: 'repayment', amount: 'RM30.00' },
          ],
        },
      ],
    });
  });
});

describe('get_recurring_and_bills', () => {
  it('finds Netflix monthly, due on the 8th, with the bill card', () => {
    const { result, card } = call('get_recurring_and_bills', {});
    expect(result).toEqual({
      series: [
        {
          key: 'MYR|expense|netflix',
          name: 'Netflix',
          kind: 'bill',
          cadence: 'monthly',
          amount: 'RM54.90',
          lastDate: '2026-11-08',
          nextDate: '2026-12-08',
          payments: 3,
          confirmed: false,
        },
      ],
      bills: [
        {
          seriesKey: 'MYR|expense|netflix',
          name: 'Netflix',
          amount: 'RM54.90',
          dueDate: '2026-12-08',
          status: 'due',
          wallet: 'Maybank',
        },
      ],
      payday: null,
    });
    expect(card).toEqual({
      kind: 'bill_due',
      seriesKey: 'MYR|expense|netflix',
      name: 'Netflix',
      amount: 5490,
      dueDate: '2026-12-08',
      walletName: 'Maybank',
      ahead: [{ name: 'Netflix', amount: 5490, dueDate: '2026-12-08' }],
      owed: [{ name: 'Raj', amountMinor: 5000 }],
    });
  });
});

describe('forecast', () => {
  it('says why there is no forecast when balances are stale', () => {
    expect(call('forecast', {}).result).toEqual({
      currency: 'MYR',
      status: 'not enough to go on',
      reasons: ['wallet balances not confirmed recently'],
    });
  });

  it('runs to payday and tests a purchase, as forecastCurrency does', () => {
    const now = kl(2026, 9, 12, 10);
    const rows = [];
    for (let d = kl(2026, 6, 20, 12); d < now; d = new Date(d.getTime() + DAY_MS))
      rows.push(tx(d, 'expense', '30', 'Mamak Corner'));
    for (const [m, d] of [
      [6, 24],
      [7, 25],
      [8, 25],
    ] as const)
      rows.push(tx(kl(2026, m, d, 7), 'income', '4000', 'Acme Sdn Bhd'));
    for (const m of [7, 8, 9]) rows.push(tx(kl(2026, m, 1, 8), 'expense', '1200', 'Landlord'));
    for (const m of [6, 7, 8]) rows.push(tx(kl(2026, m, 15, 8), 'expense', '54.90', 'Netflix'));
    const bank = {
      ...wallet('bank-myr', USER, MYR, 3000),
      balanceConfirmedAt: new Date(now.getTime() - 3 * DAY_MS).toISOString(),
    };
    const ctx: ToolContext = { ...CTX, now, projection: projectionOf(fromFacts(rows), [bank]) };
    expect(call('forecast', { extraSpend: 800 }, ctx).result).toEqual({
      currency: 'MYR',
      until: 'payday',
      date: '2026-10-25',
      daysLeft: 13,
      startBalance: 'RM8,715.30',
      bills: [{ name: 'Netflix', amount: 'RM54.90', date: '2026-10-15' }],
      billsTotal: 'RM54.90',
      income: [],
      incomeTotal: 'RM0.00',
      dayToDaySpend: { low: 'RM390.00', likely: 'RM390.00', high: 'RM390.00' },
      endBalance: { low: 'RM8,270.40', likely: 'RM8,270.40', high: 'RM8,270.40' },
      afford: {
        amount: 'RM800.00',
        worstCaseAfter: 'RM7,470.40',
        likelyAfter: 'RM7,470.40',
        fitsWorstCase: true,
      },
    });
  });
});

it('every money amount a tool returns is a formatted string, never a bare number', () => {
  const amounts = (value: unknown): unknown[] =>
    Array.isArray(value)
      ? value.flatMap(amounts)
      : value && typeof value === 'object'
        ? Object.entries(value).flatMap(([key, inner]) =>
            /total|amount|spent|budget|balance|share|left/i.test(key) &&
            !key.startsWith('days') &&
            typeof inner === 'number'
              ? [key]
              : amounts(inner),
          )
        : [];
  const bare = [
    'get_context',
    'aggregate_transactions',
    'search_transactions',
    'get_month_overview',
    'get_debts',
    'get_recurring_and_bills',
  ].flatMap((name) => amounts(call(name, {}).result));
  expect(bare).toEqual([]);
});

describe('weekend periods', () => {
  it('end today on a weekend, and on a weekday this weekend is the one coming', () => {
    expect(periodRange('this_weekend', '2026-12-06')).toEqual({
      from: '2026-12-05',
      to: '2026-12-06',
    });
    expect(periodRange('this_weekend', '2026-12-05')).toEqual({
      from: '2026-12-05',
      to: '2026-12-05',
    });
    expect(periodRange('this_weekend', '2026-12-09')).toEqual({
      from: '2026-12-12',
      to: '2026-12-13',
    });
    expect(periodRange('last_weekend', '2026-12-06')).toEqual({
      from: '2026-11-28',
      to: '2026-11-29',
    });
    expect(periodRange('last_weekend', '2026-12-09')).toEqual({
      from: '2026-12-05',
      to: '2026-12-06',
    });
  });
});
