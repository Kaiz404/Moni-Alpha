import { decimalToMinor, type CurrencyCode, type MinorAmount } from '@repo/types';
import { z } from 'zod/v4';

import {
  dayFromNumber,
  monthOf,
  shiftMonth,
  daysBetween,
  addDays,
  type DayKey,
} from '../../calendar';
import { dueWords, formatMoney, monthName, weekdayShort } from '../../glossary';
import { pickPayday, detectRecurring } from '../../money-month/recurring';
import { selectBillsAhead } from '../../money-month/bills';
import { summarizeDebts, type DebtLine } from '../../read-model/debt-summary';
import { changePhrase, comparisonFor } from '../../read-model/report';
import { categoryList, walletBalance } from '../../read-model/selections';
import { spendOf } from '../../ledger';
import type { FinanceTransaction } from '../../read-model/types';
import type { AnswerCard } from '../answer-cards';
import { forecastCurrency } from '../forecast';
import { groupRows, type Group } from './group';
import {
  agentLedger,
  currencySchema,
  DIMENSIONS,
  dimensionOf,
  MAX_ROWS,
  money,
  moneyMonthOf,
  monthKeySchema,
  otherCurrencies,
  percentChange,
  rangeFields,
  rangeLabel,
  resolveRange,
  rowFilterFields,
  rowView,
  shortHash,
  selectRows,
  share,
  signedMoney,
  sumMinor,
  TIME_DIMENSIONS,
  txFilterSchema,
  type TxFilter,
  type AgentLedger,
  type DayRange,
} from './ledger';
import { defineTool } from './types';

const toMinor = (major: number) => Math.round(major * 100);

export const getContext = defineTool({
  name: 'get_context',
  description:
    'Today, the time zone, the main currency, the wallets with balances and the categories with their ids. Call it first when you need an id or a date.',
  label: 'Getting your accounts',
  kind: 'read',
  input: z.strictObject({}),
  run(ctx) {
    const ledger = agentLedger(ctx);
    const { projection } = ctx;
    const currencies = new Set<string>([ledger.mainCurrency]);
    for (const wallet of ledger.wallets) currencies.add(wallet.currency);
    for (const tx of ledger.transactions) currencies.add(tx.currency);
    const budget = ctx.monthlyBudget == null ? null : decimalToMinor(ctx.monthlyBudget);
    return {
      result: {
        today: ledger.today,
        weekday: weekdayShort(ledger.today),
        timeZone: ctx.calendar.zone,
        mainCurrency: ledger.mainCurrency,
        currencies: [...currencies],
        monthlyBudget: budget === null ? null : money(budget, ledger.mainCurrency),
        wallets: ledger.wallets.map((wallet) => ({
          id: wallet.id,
          name: wallet.name,
          type: wallet.type,
          currency: wallet.currency,
          balance: money(
            walletBalance(
              wallet,
              (projection.transactionsByWallet[wallet.id] ?? []).flatMap((id) => {
                const tx = projection.transactionsById[id];
                return tx ? [tx] : [];
              }),
            ),
            wallet.currency,
          ),
        })),
        categories: categoryList(Object.values(ledger.categories))
          .filter((category) => category.isActive)
          .map((category) => ({
            id: category.id,
            name: category.name,
            type: category.type,
            ...(category.hidden ? { hidden: true } : {}),
          })),
      },
    };
  },
});

/** Money out, in and moved, kept apart: one total never mixes them. */
const TYPE_TOTALS = { spent: 'expense', received: 'income', transferred: 'transfer' } as const;

const groupBySchema = z.array(z.enum(DIMENSIONS)).min(1).max(2);

type Sort = 'total' | 'count' | 'key';

function sortGroups(groups: Group[], sort: Sort): Group[] {
  return [...groups].sort((a, b) =>
    sort === 'key'
      ? a.key.localeCompare(b.key)
      : sort === 'count'
        ? b.count - a.count || b.totalMinor - a.totalMinor
        : b.totalMinor - a.totalMinor || a.key.localeCompare(b.key),
  );
}

export const aggregateTransactions = defineTool({
  name: 'aggregate_transactions',
  description:
    'Totals for any filter, grouped by one or two of category, merchant, wallet, day, week, month or weekday. Gives each group its total, count, average and share, already worked out. Type all gives spent, received and transferred apart. Use it for "how much", "where", "which month" and "how many times".',
  label: 'Adding up your spending',
  kind: 'read',
  input: z.strictObject({
    filter: txFilterSchema.optional(),
    groupBy: groupBySchema.optional().describe('Leave out for one total.'),
    sortBy: z
      .enum(['total', 'count', 'key'])
      .optional()
      .describe('Default: time order for time groups, else biggest total.'),
    top: z
      .number()
      .int()
      .min(1)
      .max(MAX_ROWS)
      .optional()
      .describe(`At most ${MAX_ROWS}; the rest is summed as "others".`),
  }),
  run(ctx, { filter = {}, groupBy = [], sortBy, top = MAX_ROWS }) {
    const ledger = agentLedger(ctx);
    const range = resolveRange(filter, ledger.today);
    const currency = filter.currency ?? ledger.mainCurrency;
    const summary = (type: Exclude<TxFilter['type'], 'all' | undefined>) => {
      const typed = { ...filter, type };
      const rows = selectRows(ledger, typed, range, type);
      const totalMinor = sumMinor(rows);
      const sort: Sort =
        sortBy ?? (groupBy[0] && TIME_DIMENSIONS.has(groupBy[0]) ? 'key' : 'total');
      const groups = sortGroups(
        groupRows(
          rows,
          groupBy.map((dimension) => dimensionOf(ledger, dimension)),
          (tx) => Number(spendOf(tx)),
        ),
        sort,
      );
      const shown = groups.slice(0, top);
      const rest = groups.slice(top);
      const restMinor = rest.reduce((sum, group) => sum + group.totalMinor, 0);
      return {
        total: money(totalMinor, currency),
        count: rows.length,
        average: rows.length ? money(Math.round(totalMinor / rows.length), currency) : null,
        ...(groupBy.length
          ? {
              groupBy,
              groups: shown.map((group) => ({
                ...(groupBy.length === 1 ? { label: group.labels[0] } : { labels: group.labels }),
                total: money(group.totalMinor, currency),
                count: group.count,
                average: money(Math.round(group.totalMinor / group.count), currency),
                share: share(group.totalMinor, totalMinor),
              })),
              ...(rest.length
                ? {
                    others: {
                      groups: rest.length,
                      total: money(restMinor, currency),
                      share: share(restMinor, totalMinor),
                    },
                  }
                : {}),
            }
          : {}),
        alsoInOtherCurrencies: filter.currency ? [] : otherCurrencies(ledger, typed, range, type),
      };
    };
    const head = { currency, range: rangeLabel(range), type: filter.type ?? 'expense' };
    if (filter.type !== 'all') return { result: { ...head, ...summary(filter.type ?? 'expense') } };
    const byType = Object.entries(TYPE_TOTALS).flatMap(([key, type]) => {
      const part = summary(type);
      return part.count || part.alsoInOtherCurrencies.length ? [[key, part] as const] : [];
    });
    return { result: { ...head, ...Object.fromEntries(byType) } };
  },
});

const spanSchema = z.strictObject(rangeFields).describe('A period, or from and to.');

type Span = { range: DayRange; label: string };

/** The month a span names when it is one whole month (or this month so far). */
function spanMonth(span: z.infer<typeof spanSchema>, today: DayKey): string | null {
  if (span.from || span.to || !span.period) return null;
  if (span.period === 'this_month') return monthOf(today);
  if (span.period === 'last_month') return shiftMonth(monthOf(today), -1);
  return /^\d{4}-\d{2}$/.test(span.period) ? span.period : null;
}

export const comparePeriods = defineTool({
  name: 'compare_periods',
  description:
    'Compares two periods for the same filter: totals, difference and percent change, overall and per group. Leave out b to compare with the period just before; a month is compared like for like with the month before (this month against the same days last month).',
  label: 'Comparing periods',
  kind: 'read',
  input: z.strictObject({
    filter: z.strictObject(rowFilterFields).optional(),
    a: spanSchema,
    b: spanSchema.optional(),
    groupBy: z.enum(['category', 'merchant', 'wallet']).optional(),
  }),
  run(ctx, { filter = {}, a, b, groupBy }) {
    const ledger = agentLedger(ctx);
    const currency = filter.currency ?? ledger.mainCurrency;
    const aRange = resolveRange(a, ledger.today);
    if (!aRange.from || !aRange.to)
      return { result: { error: 'a needs a period, or both from and to' } };
    const aSpan: Span = { range: aRange, label: rangeLabel(aRange) };
    let bSpan: Span;
    let comparison: ReturnType<typeof comparisonFor> | null = null;
    const month = spanMonth(a, ledger.today);
    if (b) {
      const range = resolveRange(b, ledger.today);
      if (!range.from || !range.to)
        return { result: { error: 'b needs a period, or both from and to' } };
      bSpan = { range, label: rangeLabel(range) };
    } else if (month) {
      comparison = comparisonFor(month, ctx.now, ctx.calendar);
      bSpan = { range: comparison.range, label: comparison.label };
      aSpan.label = monthName(month);
    } else {
      const days = daysBetween(aRange.from, aRange.to) + 1;
      const range = { from: addDays(aRange.from, -days), to: addDays(aRange.from, -1) };
      bSpan = { range, label: rangeLabel(range) };
    }
    const aRows = selectRows(ledger, filter, aSpan.range, 'expense');
    const bRows = selectRows(ledger, filter, bSpan.range, 'expense');
    const aMinor = sumMinor(aRows);
    const bMinor = sumMinor(bRows);
    const side = (span: Span, rows: FinanceTransaction[], minor: number) => ({
      label: span.label,
      from: span.range.from,
      to: span.range.to,
      total: money(minor, currency),
      count: rows.length,
    });
    let groups: unknown[] | undefined;
    if (groupBy) {
      const dimension = dimensionOf(ledger, groupBy);
      const amount = (tx: FinanceTransaction) => Number(spendOf(tx));
      const before = new Map(
        groupRows(bRows, [dimension], amount).map((group) => [group.key, group]),
      );
      const after = new Map(
        groupRows(aRows, [dimension], amount).map((group) => [group.key, group]),
      );
      const keys = new Set([...after.keys(), ...before.keys()]);
      groups = [...keys]
        .map((key) => {
          const x = after.get(key)?.totalMinor ?? 0;
          const y = before.get(key)?.totalMinor ?? 0;
          return { label: (after.get(key) ?? before.get(key))!.labels[0], x, y };
        })
        .sort((p, q) => Math.abs(q.x - q.y) - Math.abs(p.x - p.y) || q.x - p.x)
        .slice(0, MAX_ROWS)
        .map(({ label, x, y }) => ({
          label,
          a: money(x, currency),
          b: money(y, currency),
          difference: signedMoney(x - y, currency),
          change: percentChange(x, y),
        }));
    }
    return {
      result: {
        currency,
        a: side(aSpan, aRows, aMinor),
        b: side(bSpan, bRows, bMinor),
        difference: signedMoney(aMinor - bMinor, currency),
        change: percentChange(aMinor, bMinor),
        ...(comparison ? { phrase: changePhrase(aMinor, bMinor, comparison, currency) } : {}),
        ...(groups ? { groupBy, groups } : {}),
      },
    };
  },
});

const SORTS = {
  newest: (x: FinanceTransaction, y: FinanceTransaction) =>
    y.transactionDate.localeCompare(x.transactionDate),
  oldest: (x: FinanceTransaction, y: FinanceTransaction) =>
    x.transactionDate.localeCompare(y.transactionDate),
  largest: (x: FinanceTransaction, y: FinanceTransaction) =>
    Number(y.amountMinor) - Number(x.amountMinor),
  smallest: (x: FinanceTransaction, y: FinanceTransaction) =>
    Number(x.amountMinor) - Number(y.amountMinor),
};

/** JSON with keys in order, so the same search always reads the same. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object')
    return `{${Object.keys(value)
      .sort()
      .flatMap((key) => {
        const v = (value as Record<string, unknown>)[key];
        return v === undefined ? [] : [`${JSON.stringify(key)}:${canonical(v)}`];
      })
      .join(',')}}`;
  return JSON.stringify(value);
}

/** A short hash of the search a cursor belongs to. */
function searchKey(filter: unknown, sort: string): string {
  return shortHash(canonical({ filter, sort }));
}

/** A cursor is the next row's offset and the search it pages, as "20.k3x9a1". */
function readCursor(cursor: string | undefined, key: string): number | { error: string } {
  if (cursor === undefined) return 0;
  const match = /^(\d+)\.([0-9a-z]+)$/.exec(cursor);
  if (!match || match[2] !== key)
    return {
      error:
        'this cursor is from another search: send the same filter and sort as the search that gave it, or leave cursor out to start again',
    };
  return Number(match[1]);
}

export const searchTransactions = defineTool({
  name: 'search_transactions',
  description: `Finds transactions by text, merchant, amount range, dates, wallet, category or receipt. Returns at most ${MAX_ROWS} rows with their ids (for drafts), the number found and what they add up to; pass nextCursor back for more.`,
  label: 'Looking through your transactions',
  kind: 'read',
  input: z.strictObject({
    filter: txFilterSchema.optional(),
    sort: z.enum(['newest', 'oldest', 'largest', 'smallest']).optional(),
    limit: z.number().int().min(1).max(MAX_ROWS).optional().describe('Default 10.'),
    cursor: z
      .string()
      .max(24)
      .optional()
      .describe('nextCursor from the last search, with the same filter and sort.'),
  }),
  run(ctx, { filter = {}, sort = 'newest', limit = 10, cursor }) {
    const ledger = agentLedger(ctx);
    const key = searchKey(filter, sort);
    const offset = readCursor(cursor, key);
    if (typeof offset !== 'number') return { result: offset };
    const range = resolveRange(filter, ledger.today);
    const currency = filter.currency ?? ledger.mainCurrency;
    const rows = selectRows(ledger, filter, range, 'all').sort(SORTS[sort]);
    const page = rows.slice(offset, offset + limit);
    const of = (type: FinanceTransaction['type']) =>
      sumMinor(rows.filter((tx) => tx.type === type));
    const totals = { spent: of('expense'), received: of('income'), transferred: of('transfer') };
    return {
      result: {
        currency,
        range: rangeLabel(range),
        found: rows.length,
        totals: Object.fromEntries(
          Object.entries(totals).flatMap(([key, minor]) =>
            minor ? [[key, money(minor, currency)]] : [],
          ),
        ),
        rows: page.map((tx) => rowView(ledger, tx)),
        nextCursor: offset + limit < rows.length ? `${offset + limit}.${key}` : null,
        alsoInOtherCurrencies: filter.currency ? [] : otherCurrencies(ledger, filter, range, 'all'),
      },
    };
  },
});

export const getMonthOverview = defineTool({
  name: 'get_month_overview',
  description:
    "A budget month as the Budget tab shows it: spent, budget, what is left after bills and debts due, days left, daily pace, bills due and each category's spend against its budget. Any past month too. Give categoryId for one category.",
  label: 'Checking your budget',
  kind: 'read',
  input: z.strictObject({
    month: monthKeySchema.optional().describe('YYYY-MM. Default this month.'),
    currency: currencySchema.optional(),
    categoryId: z.string().optional(),
  }),
  run(ctx, { month: asked, currency: askedCurrency, categoryId }) {
    const ledger = agentLedger(ctx);
    const thisMonth = monthOf(ledger.today);
    const month = asked ?? thisMonth;
    if (month > thisMonth) return { result: { error: `${month} has not started yet` } };
    const currency = askedCurrency ?? ledger.mainCurrency;
    const view = moneyMonthOf(ledger, month, currency);
    const m = (minor: number) => money(minor, currency);
    const whole = (minor: number) => formatMoney(minor, currency, { whole: true });
    const categories = [...view.budgeted, ...view.unbudgeted];
    const categoryView = (c: (typeof categories)[number]) => ({
      id: c.categoryId,
      name: c.name,
      spent: m(Number(c.spentMinor)),
      budget: c.budgetMinor === null ? null : m(Number(c.budgetMinor)),
      ...(c.budgetMinor === null
        ? {}
        : {
            left: m(Number(c.budgetMinor) - Number(c.spentMinor)),
            used: share(Number(c.spentMinor), Number(c.budgetMinor)),
          }),
    });
    const picked = categoryId ? categories.find((c) => c.categoryId === categoryId) : undefined;
    if (categoryId && !picked && !ledger.categories[categoryId])
      return { result: { error: `no category ${categoryId}; get ids from get_context` } };
    const pickedView = picked
      ? categoryView(picked)
      : categoryId
        ? { id: categoryId, name: ledger.categories[categoryId]!.name, spent: m(0), budget: null }
        : undefined;
    const left = view.left;
    const isMain = currency === ledger.mainCurrency && view.isCurrent;
    let card: AnswerCard | undefined;
    if (isMain && categoryId)
      card = {
        kind: 'category_spend',
        categoryId,
        spent: picked ? Number(picked.spentMinor) : 0,
        budget: picked?.budgetMinor == null ? null : Number(picked.budgetMinor),
      };
    else if (isMain && view.budgetMinor !== null && left)
      card = {
        kind: 'budget_progress',
        spent: Number(view.spentMinor),
        budget: Number(view.budgetMinor),
        left: Number(left.leftMinor),
        daysLeft: left.daysLeft,
      };
    return {
      result: {
        month,
        label: `${monthName(month)} ${month.slice(0, 4)}`,
        currency,
        current: view.isCurrent,
        spent: m(Number(view.spentMinor)),
        budget: view.budgetMinor === null ? null : m(Number(view.budgetMinor)),
        ...(view.isCurrent ? { daysLeft: view.daysLeft } : {}),
        ...(left
          ? {
              leftAfterBillsAndDebts: whole(Number(left.leftMinor)),
              perDayLeft:
                left.daysLeft > 0
                  ? whole(Math.trunc(Number(left.leftMinor) / left.daysLeft))
                  : null,
              billsStillDue: m(Number(left.billsMinor)),
              debtsDue: left.debtsDue.map((debt) => ({
                name: debt.name,
                amount: m(Number(debt.amountMinor)),
              })),
            }
          : {}),
        ...(view.evenPaceMinor !== null ? { evenPacePerDay: m(Number(view.evenPaceMinor)) } : {}),
        ...(view.paceDays
          ? { daysAtOrUnderPace: `${view.paceDays.atOrUnder} of ${view.paceDays.counted}` }
          : {}),
        ...(view.words.budgetLine ? { summary: view.words.budgetLine } : {}),
        ...(pickedView
          ? { category: pickedView }
          : {
              categories: [...categories]
                .sort((x, y) => Number(y.spentMinor) - Number(x.spentMinor))
                .slice(0, MAX_ROWS)
                .map(categoryView),
            }),
        billsDue: view.billsDue.slice(0, MAX_ROWS).map((bill) => ({
          name: bill.name,
          amount: m(Number(bill.amountMinor)),
          dueDate: bill.dueDate,
        })),
      },
      ...(card ? { card } : {}),
    };
  },
});

function debtView(ledger: AgentLedger, line: DebtLine, withActivity: boolean) {
  const { ctx } = ledger;
  const { debt } = line;
  const m = (minor: number) => money(minor, debt.currency);
  const daysLeft = debt.dueDate ? daysBetween(ledger.today, debt.dueDate) : null;
  return {
    id: debt.id,
    person: debt.counterpartyName,
    direction: debt.direction === 'owed_to_me' ? 'they owe me' : 'I owe them',
    state: line.state,
    balance: m(Number(line.balanceMinor)),
    principal: m(Number(line.principalMinor)),
    repaid: m(Number(line.repaidMinor)),
    ...(debt.dueDate ? { dueDate: debt.dueDate, due: dueWords(daysLeft!) } : {}),
    ...(withActivity
      ? {
          activity: (ctx.projection.debtActivityIdsByDebt[debt.id] ?? [])
            .flatMap((id) => {
              const activity = ctx.projection.debtActivitiesById[id];
              return activity ? [activity] : [];
            })
            .sort((x, y) => x.activityDate.localeCompare(y.activityDate))
            .slice(-MAX_ROWS)
            .map((activity) => ({
              date: ctx.calendar.dayKey(activity.activityDate),
              kind: activity.kind,
              amount: m(Number(activity.amountMinor)),
            })),
        }
      : {}),
  };
}

export const getDebts = defineTool({
  name: 'get_debts',
  description:
    'Money owed between the user and other people: totals each way, each debt with its balance, due date and state. Give person for one person, with every payment.',
  label: 'Checking your debts',
  kind: 'read',
  input: z.strictObject({
    direction: z.enum(['owed_to_me', 'i_owe']).optional(),
    status: z.enum(['open', 'closed', 'all']).optional().describe('Default open.'),
    person: z.string().max(80).optional().describe('Part of the name, any case.'),
    currency: currencySchema.optional(),
  }),
  run(ctx, { direction, status = 'open', person, currency: askedCurrency }) {
    const ledger = agentLedger(ctx);
    const currency = (askedCurrency ?? ledger.mainCurrency) as CurrencyCode;
    const debts = Object.values(ctx.projection.debtsById).filter(
      (debt) => debt.userId === ctx.userId,
    );
    const activities = Object.values(ctx.projection.debtActivitiesById);
    const summary = summarizeDebts(debts, activities, ctx.now, currency, ctx.calendar);
    const name = person?.trim().toLowerCase();
    const lines = [
      ...(status === 'closed' ? [] : summary.open),
      ...(status === 'open' ? [] : summary.closed),
    ].filter(
      (line) =>
        (!direction || line.debt.direction === direction) &&
        (!name || line.debt.counterpartyName.toLowerCase().includes(name)),
    );
    const others = [
      ...new Set(debts.filter((debt) => debt.currency !== currency).map((debt) => debt.currency)),
    ];
    const owing = (side: DebtLine['debt']['direction']) =>
      lines
        .filter((line) => line.state === 'open' && line.debt.direction === side)
        .reduce((sum, line) => sum + Number(line.balanceMinor), 0);
    const owedToMe = owing('owed_to_me');
    const iOwe = owing('i_owe');
    return {
      result: {
        currency,
        owedToMe: money(owedToMe, currency),
        iOwe: money(iOwe, currency),
        net: signedMoney(owedToMe - iOwe, currency),
        found: lines.length,
        debts: lines.slice(0, MAX_ROWS).map((line) => debtView(ledger, line, !!name)),
        ...(others.length ? { alsoDebtsIn: others.sort() } : {}),
      },
    };
  },
});

export const getRecurringAndBills = defineTool({
  name: 'get_recurring_and_bills',
  description:
    'Bills, subscriptions and regular income found in the ledger: each series with its amount, cadence and next date; the bills of this month and next with due, paid or skipped; and the payday.',
  label: 'Checking your bills',
  kind: 'read',
  input: z.strictObject({
    kind: z.enum(['bill', 'subscription', 'income']).optional(),
    name: z.string().max(80).optional().describe('Part of the bill or merchant name, any case.'),
  }),
  run(ctx, { kind, name }) {
    const ledger = agentLedger(ctx);
    const overrides = ctx.overrides ?? [];
    const match = (label: string) =>
      !name || label.toLowerCase().includes(name.trim().toLowerCase());
    const series = detectRecurring(
      ledger.transactions,
      overrides,
      ctx.now,
      ctx.calendar,
      ledger.categoryNames,
    );
    const payday = pickPayday(series);
    const allBills = selectBillsAhead(ctx.now, ledger.transactions, overrides, ctx.calendar);
    const bills = allBills.filter((bill) => match(bill.name));
    const listed = series.filter((s) => (!kind || s.kind === kind) && match(s.label));
    const thisMonth = monthOf(ledger.today);
    const due = bills.filter(
      (bill) =>
        bill.status === 'due' &&
        bill.currency === ledger.mainCurrency &&
        monthOf(bill.dueDate) === thisMonth,
    );
    const first = due[0];
    let card: AnswerCard | undefined;
    if (first) {
      const ahead = allBills.filter(
        (bill) =>
          bill.status === 'due' &&
          bill.currency === ledger.mainCurrency &&
          monthOf(bill.dueDate) === thisMonth &&
          bill.dueDate >= first.dueDate,
      );
      card = {
        kind: 'bill_due',
        seriesKey: first.seriesKey,
        name: first.name,
        amount: Number(first.amountMinor),
        dueDate: first.dueDate,
        walletName: first.walletId ? (ledger.walletNames[first.walletId] ?? null) : null,
        ahead: ahead.map((bill) => ({
          name: bill.name,
          amount: Number(bill.amountMinor),
          dueDate: bill.dueDate,
        })),
        owed: moneyMonthOf(ledger, thisMonth, ledger.mainCurrency).left?.debtsDue ?? [],
      };
    }
    return {
      result: {
        series: listed.slice(0, MAX_ROWS).map((s) => ({
          key: s.key,
          name: s.label,
          kind: s.kind,
          cadence: s.cadence,
          amount: money(Number(s.expectedAmountMinor), s.currency),
          lastDate: dayFromNumber(s.lastDay),
          nextDate: dayFromNumber(s.nextExpectedDay),
          payments: s.occurrences,
          confirmed: s.confirmed,
        })),
        bills: bills.slice(0, MAX_ROWS).map((bill) => ({
          seriesKey: bill.seriesKey,
          name: bill.name,
          amount: money(Number(bill.amountMinor), bill.currency),
          dueDate: bill.dueDate,
          status: bill.status,
          wallet: bill.walletId ? (ledger.walletNames[bill.walletId] ?? null) : null,
        })),
        payday: payday
          ? {
              name: payday.label,
              amount: money(Number(payday.expectedAmountMinor), payday.currency),
              nextDate: dayFromNumber(payday.nextExpectedDay),
            }
          : null,
      },
      ...(card ? { card } : {}),
    };
  },
});

export const forecast = defineTool({
  name: 'forecast',
  description:
    'Cash outlook to the next payday or the end of the month: money now in cash, bank and e-wallets, bills and income still to come, and a low, likely and high end balance. Give extraSpend for "can I afford X".',
  label: 'Looking ahead',
  kind: 'read',
  input: z.strictObject({
    currency: currencySchema.optional(),
    extraSpend: z
      .number()
      .positive()
      .optional()
      .describe('A purchase to test, in the currency, e.g. 600.'),
  }),
  run(ctx, { currency: askedCurrency, extraSpend }) {
    const ledger = agentLedger(ctx);
    const currency = askedCurrency ?? ledger.mainCurrency;
    const series = detectRecurring(
      ledger.transactions,
      ctx.overrides ?? [],
      ctx.now,
      ctx.calendar,
      ledger.categoryNames,
    );
    const result = forecastCurrency({
      currency,
      wallets: ledger.wallets,
      transactions: ledger.transactions,
      series,
      payday: pickPayday(series.filter((s) => s.currency === currency)),
      now: ctx.now,
      calendar: ctx.calendar,
      extraSpendMinor: extraSpend === undefined ? null : (toMinor(extraSpend) as MinorAmount),
    });
    if (result.status === 'insufficient')
      return { result: { currency, status: 'not enough to go on', reasons: result.reasons } };
    const m = (major: number) => money(toMinor(major), currency);
    const band = (b: { low: number; likely: number; high: number }) => ({
      low: m(b.low),
      likely: m(b.likely),
      high: m(b.high),
    });
    return {
      result: {
        currency,
        until: result.horizon === 'payday' ? 'payday' : 'end of month',
        date: result.horizonDate,
        daysLeft: result.daysLeft,
        startBalance: m(result.startBalance),
        bills: result.bills
          .slice(0, MAX_ROWS)
          .map((bill) => ({ name: bill.name, amount: m(bill.amount), date: bill.date })),
        billsTotal: m(result.billsTotal),
        income: result.income
          .slice(0, MAX_ROWS)
          .map((line) => ({ name: line.name, amount: m(line.amount), date: line.date })),
        incomeTotal: m(result.incomeTotal),
        dayToDaySpend: band(result.variableSpend),
        endBalance: band(result.endBalance),
        ...(result.afford
          ? {
              afford: {
                amount: m(result.afford.amount),
                worstCaseAfter: m(result.afford.worstCaseAfter),
                likelyAfter: m(result.afford.likelyAfter),
                fitsWorstCase: result.afford.fitsWorstCase,
              },
            }
          : {}),
      },
    };
  },
});
