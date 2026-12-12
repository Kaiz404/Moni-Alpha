import { describe, expect, it } from 'vitest';
import type { CurrencyCode, MinorAmount } from '@repo/types';

import {
  allTimeRange,
  filterActivity,
  groupActivityDays,
  orderRange,
  rangeLabel,
  rangePresets,
  withinRange,
  type ActivityFilter,
} from '../activity-filter';
import type { FinanceTransaction } from '../types';
import { createCalendar } from '../../calendar';

const KL = createCalendar('Asia/Kuala_Lumpur');

function row(
  id: string,
  merchant: string | null,
  date: Date,
  over: Partial<FinanceTransaction> = {},
): FinanceTransaction {
  return {
    id,
    splitId: null,
    myShareMinor: null,
    userId: 'kai',
    receiptImageUrl: null,
    metadata: {},
    updatedAt: '2026-10-01T00:00:00.000Z',
    walletId: 'maybank',
    amountMinor: 1000 as MinorAmount,
    currency: 'MYR' as CurrencyCode,
    type: 'expense',
    analysisExcluded: false,
    debtActivityId: null,
    categoryId: null,
    transferToWalletId: null,
    linkedTransactionId: null,
    description: null,
    merchant,
    notes: null,
    transactionDate: date.toISOString(),
    locationLatitude: null,
    locationLongitude: null,
    locationName: null,
    placeId: null,
    placeCoordsAt: null,
    autoAdded: false,
    balanceCorrection: false,
    createdAt: date.toISOString(),
    ...over,
  };
}

const MYR = 'MYR' as CurrencyCode;
const all: ActivityFilter = {
  query: '',
  walletIds: [],
  kind: 'all',
  categoryNames: { food: 'Food & Dining' },
};

const grab = row('grab', 'Grab', new Date('2026-10-12T09:00:00+08:00'));
const grabFood = row('grab-food', 'GrabFood', new Date('2026-10-14T12:00:00+08:00'));
const tesco = row('tesco', 'Tesco', new Date('2026-10-13T18:00:00+08:00'));
const ids = (rows: FinanceTransaction[]) => rows.map((r) => r.id);

describe('filterActivity', () => {
  it('keeps the two Grab rows for "grab", newest first', () => {
    expect(ids(filterActivity([grab, tesco, grabFood], { ...all, query: 'grab' }))).toEqual([
      'grab-food',
      'grab',
    ]);
  });

  it('lists a USD wallet row beside ringgit ones, and keeps to one currency when asked', () => {
    const wise = row('wise', 'Grab', new Date('2026-10-14T08:00:00+08:00'), {
      currency: 'USD' as CurrencyCode,
      walletId: 'wise',
    });
    expect(ids(filterActivity([grab, wise], all))).toEqual(['wise', 'grab']);
    expect(ids(filterActivity([grab, wise], { ...all, currency: MYR }))).toEqual(['grab']);
  });

  it('matches the category name, the note, and the start of the amount', () => {
    const lunch = row('lunch', 'Mamak Ali', new Date('2026-10-14T13:00:00+08:00'), {
      categoryId: 'food',
      notes: 'With Mei',
      amountMinor: 1890 as MinorAmount,
    });
    const rows = [lunch, tesco];
    expect(ids(filterActivity(rows, { ...all, query: 'food & dining' }))).toEqual(['lunch']);
    expect(ids(filterActivity(rows, { ...all, query: 'mei' }))).toEqual(['lunch']);
    expect(ids(filterActivity(rows, { ...all, query: 'RM18.9' }))).toEqual(['lunch']);
    expect(ids(filterActivity(rows, { ...all, query: '8.90' }))).toEqual([]);
  });

  it('keeps a transfer into the chosen wallet and filters by kind', () => {
    const reload = row('reload', null, new Date('2026-10-13T08:00:00+08:00'), {
      type: 'transfer',
      transferToWalletId: 'tng',
    });
    const rows = [grabFood, reload, tesco, grab];
    expect(ids(filterActivity(rows, { ...all, walletIds: ['tng'] }))).toEqual(['reload']);
    expect(ids(filterActivity(rows, { ...all, kind: 'transfer' }))).toEqual(['reload']);
  });

  it('keeps the rows of every chosen wallet and transfers into or out of any of them', () => {
    const tngLunch = row('tng-lunch', 'Mamak', new Date('2026-10-14T13:00:00+08:00'), { walletId: 'tng' });
    const cashTaxi = row('cash-taxi', 'Taxi', new Date('2026-10-14T09:00:00+08:00'), { walletId: 'cash' });
    const reload = row('reload', null, new Date('2026-10-13T08:00:00+08:00'), {
      type: 'transfer',
      transferToWalletId: 'tng',
    });
    const withdraw = row('withdraw', null, new Date('2026-10-12T08:00:00+08:00'), {
      type: 'transfer',
      walletId: 'cash',
      transferToWalletId: 'savings',
    });
    const rows = [tngLunch, cashTaxi, reload, withdraw, tesco];
    expect(ids(filterActivity(rows, { ...all, walletIds: ['tng', 'cash'] }))).toEqual([
      'tng-lunch',
      'cash-taxi',
      'reload',
      'withdraw',
    ]);
    expect(ids(filterActivity(rows, { ...all, walletIds: ['savings'] }))).toEqual(['withdraw']);
    expect(ids(filterActivity(rows, all))).toEqual([
      'tng-lunch',
      'cash-taxi',
      'tesco',
      'reload',
      'withdraw',
    ]);
  });

  it('orders by the moment, whichever way the date is written', () => {
    const later = row('later', null, new Date(Date.UTC(2026, 9, 14, 12)));
    const earlier = { ...row('earlier', null, new Date(0)), transactionDate: '2026-10-14T19:00:00+08:00' };
    expect(ids(filterActivity([earlier, later], all))).toEqual(['later', 'earlier']);
  });
});

describe('withinRange', () => {
  const sep30Late = row('sep30', null, new Date('2026-09-30T23:59:00+08:00'));
  const oct1Early = row('oct1', null, new Date('2026-10-01T00:00:00+08:00'));
  const oct14Late = row('oct14', null, new Date('2026-10-14T23:59:59+08:00'));
  const oct15Early = row('oct15', null, new Date('2026-10-15T00:00:00+08:00'));
  const rows = [oct15Early, oct14Late, oct1Early, sep30Late];

  it('includes both end days, whole, and nothing past them', () => {
    expect(ids([...withinRange(rows, { from: '2026-10-01', to: '2026-10-14' }, KL)])).toEqual([
      'oct14',
      'oct1',
    ]);
  });

  it('holds one day', () => {
    expect(ids([...withinRange(rows, { from: '2026-10-14', to: '2026-10-14' }, KL)])).toEqual(['oct14']);
  });

  it('keeps every row for all time', () => {
    expect(ids([...withinRange(rows, null, KL)])).toEqual(['oct15', 'oct14', 'oct1', 'sep30']);
  });
});

describe('orderRange', () => {
  it('swaps reversed ends', () => {
    expect(orderRange('2026-10-14', '2026-10-01')).toEqual({ from: '2026-10-01', to: '2026-10-14' });
    expect(orderRange('2026-10-01', '2026-10-14')).toEqual({ from: '2026-10-01', to: '2026-10-14' });
  });
});

describe('rangePresets', () => {
  it('gives the sheet its six choices for a day in the month', () => {
    expect(rangePresets(new Date('2026-10-14T12:00:00+08:00'), KL).map(({ label, range }) => [label, range])).toEqual([
      ['This month', { from: '2026-10-01', to: '2026-10-31' }],
      ['Last month', { from: '2026-09-01', to: '2026-09-30' }],
      ['Last 30 days', { from: '2026-09-15', to: '2026-10-14' }],
      ['Last 3 months', { from: '2026-07-15', to: '2026-10-14' }],
      ['This year', { from: '2026-01-01', to: '2026-12-31' }],
      ['All time', null],
    ]);
  });

  it('keeps the last 3 months sensible from a day a shorter month lacks', () => {
    const lastThree = rangePresets(new Date('2026-05-31T12:00:00+08:00'), KL)[3];
    expect(lastThree!.range).toEqual({ from: '2026-03-01', to: '2026-05-31' });
  });

  it('crosses into last year in January', () => {
    expect(rangePresets(new Date('2027-01-05T00:00:00+08:00'), KL)[1]!.range).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
    });
  });
});

describe('allTimeRange', () => {
  const now = new Date('2026-12-02T12:00:00+08:00');

  it('runs from the first transaction day, in local time, to today', () => {
    const rows = [
      { transactionDate: '2026-11-20T10:00:00+08:00' },
      { transactionDate: '2026-03-04T20:00:00Z' },
      { transactionDate: '2026-12-01T09:00:00+08:00' },
    ];
    expect(allTimeRange(rows, now, KL)).toEqual({ from: '2026-03-05', to: '2026-12-02' });
  });

  it('is today alone with no transactions', () => {
    expect(allTimeRange([], now, KL)).toEqual({ from: '2026-12-02', to: '2026-12-02' });
  });
});

describe('rangeLabel', () => {
  const now = new Date('2026-10-14T12:00:00+08:00');
  it.each([
    [{ from: '2026-10-01', to: '2026-10-31' }, 'Oct 2026'],
    [{ from: '2026-01-01', to: '2026-12-31' }, '2026'],
    [{ from: '2026-10-01', to: '2026-10-14' }, '1 Oct to 14 Oct'],
    [{ from: '2026-09-14', to: '2026-09-14' }, 'Mon 14 Sep'],
    [{ from: '2026-09-15', to: '2026-10-14' }, 'Last 30 days'],
    [{ from: '2026-07-15', to: '2026-10-14' }, 'Last 3 months'],
    [{ from: '2025-03-01', to: '2025-03-09' }, '1 Mar to 9 Mar 2025'],
    [{ from: '2025-12-20', to: '2026-01-02' }, '20 Dec 2025 to 2 Jan 2026'],
  ])('reads %j as %s', (range, label) => {
    expect(rangeLabel(range, now, KL)).toBe(label);
  });
});

describe('groupActivityDays', () => {
  it('totals spending and money in per local day, leaving transfers out', () => {
    const salary = row('salary', 'Salary', new Date('2026-10-14T09:00:00+08:00'), {
      type: 'income',
      amountMinor: 420000 as MinorAmount,
    });
    const reload = row('reload', null, new Date('2026-10-14T08:00:00+08:00'), {
      type: 'transfer',
      amountMinor: 10000 as MinorAmount,
    });
    const days = groupActivityDays(filterActivity([grab, grabFood, salary, reload, tesco], all), KL, MYR);
    expect(
      days.map((day) => [day.key, ids(day.transactions), day.spentMinor, day.inMinor]),
    ).toEqual([
      ['2026-10-14', ['grab-food', 'salary', 'reload'], 1000, 420000],
      ['2026-10-13', ['tesco'], 1000, 0],
      ['2026-10-12', ['grab'], 1000, 0],
    ]);
  });

  it("counts a split bill's share in its day's spending, as its row shows it (#241)", () => {
    const lunch = row('lunch', 'Mamak', new Date('2026-10-14T12:00:00+08:00'), {
      amountMinor: 1250 as MinorAmount,
      splitId: 's',
      myShareMinor: 418 as MinorAmount,
    });
    expect(groupActivityDays([lunch], KL, MYR).map((day) => day.spentMinor)).toEqual([418]);
  });

  it('totals only the given currency, while every row stays in its day', () => {
    const yen = row('yen', 'Lawson', new Date('2026-10-14T10:00:00+08:00'), {
      currency: 'JPY' as CurrencyCode,
      amountMinor: 50000 as MinorAmount,
    });
    const [day] = groupActivityDays(filterActivity([grabFood, yen], all), KL, MYR);
    expect([ids(day!.transactions), day!.spentMinor]).toEqual([['grab-food', 'yen'], 1000]);
  });

  it("files a row under the calendar's day, not the process zone's", () => {
    const morning = row('morning', null, new Date('2026-10-14T09:00:00+08:00'));
    expect(groupActivityDays([morning], KL, MYR).map((day) => day.key)).toEqual(['2026-10-14']);
    expect(
      groupActivityDays([morning], createCalendar('America/New_York'), MYR).map((day) => day.key),
    ).toEqual(['2026-10-13']);
  });
});
