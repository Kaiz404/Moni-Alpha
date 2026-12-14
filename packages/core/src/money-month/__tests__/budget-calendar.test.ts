import { describe, expect, it } from 'vitest';
import type { CurrencyCode, MinorAmount, UpcomingBill } from '@repo/types';

import { createCalendar } from '../../calendar';
import type { FinanceTransaction } from '../../read-model/types';
import {
  budgetCalendar,
  calendarDayLine,
  calendarPace,
  compactAmount,
  type CalendarTile,
} from '../budget-calendar';

const MYR = 'MYR' as CurrencyCode;
const KL = createCalendar('Asia/Kuala_Lumpur');
const LA = createCalendar('America/Los_Angeles');
const sen = (ringgit: number) => Math.round(ringgit * 100) as MinorAmount;

let nextId = 1;
function spend(at: string, ringgit: number, categoryId: string | null, over: Partial<FinanceTransaction> = {}): FinanceTransaction {
  return {
    id: `t${nextId++}`,
    splitId: null,
    myShareMinor: null,
    userId: 'u',
    receiptImageUrl: null,
    metadata: {},
    updatedAt: at,
    walletId: 'maybank',
    amountMinor: sen(ringgit),
    currency: MYR,
    type: 'expense',
    analysisExcluded: false,
    debtActivityId: null,
    categoryId,
    transferToWalletId: null,
    linkedTransactionId: null,
    description: null,
    merchant: null,
    notes: null,
    transactionDate: at,
    locationLatitude: null,
    locationLongitude: null,
    locationName: null,
    placeId: null,
    placeCoordsAt: null,
    autoAdded: false,
    balanceCorrection: false,
    createdAt: at,
    ...over,
  };
}

const noonKL = (day: string) => `${day}T12:00:00+08:00`;

const categoriesById = {
  food: { icon: 'silverware-fork-knife', color: '#FF7F70' },
  shop: { icon: 'shopping', color: '#FF9F66' },
  subs: { icon: 'play-box', color: '#A98CF5' },
};

const netflix: UpcomingBill = {
  seriesKey: 'MYR|expense|netflix',
  name: 'Netflix',
  amountMinor: sen(54.9),
  currency: MYR,
  dueDate: '2026-11-28',
  status: 'due',
  walletId: null,
  categoryId: 'subs',
};

function november(paceMinor: MinorAmount | null, transactions: FinanceTransaction[]) {
  return budgetCalendar({
    month: '2026-11',
    throughDay: 26,
    spend: transactions,
    categoriesById,
    paceMinor,
    bills: [netflix, { ...netflix, name: 'Paid', dueDate: '2026-11-20', status: 'paid' }],
    calendar: KL,
  });
}

const tileOn = (tiles: CalendarTile[], day: string) => tiles.find((tile) => tile.day === day)!;

describe('budgetCalendar', () => {
  it('lays November 2026 out as six Monday-first rows with October and December around it', () => {
    const tiles = november(sen(110), []);
    expect(tiles).toHaveLength(42);
    expect(tiles.slice(0, 7).map((tile) => `${tile.kind} ${tile.date}`)).toEqual([
      'outside 26',
      'outside 27',
      'outside 28',
      'outside 29',
      'outside 30',
      'outside 31',
      'counted 1',
    ]);
    expect(tiles.slice(35).map((tile) => `${tile.kind} ${tile.date}`)).toEqual([
      'ahead 30',
      'outside 1',
      'outside 2',
      'outside 3',
      'outside 4',
      'outside 5',
      'outside 6',
    ]);
  });

  it('stacks a day biggest category first, filling the share of twice the RM110 pace', () => {
    const tiles = november(sen(110), [
      spend(noonKL('2026-11-05'), 22, 'food'),
      spend(noonKL('2026-11-05'), 88, 'shop'),
    ]);
    expect(tileOn(tiles, '2026-11-05')).toEqual({
      kind: 'counted',
      day: '2026-11-05',
      date: 5,
      spentMinor: sen(110),
      bands: [
        { categoryId: 'shop', color: '#FF9F66', spentMinor: sen(88), height: 0.4 },
        { categoryId: 'food', color: '#FF7F70', spentMinor: sen(22), height: 0.1 },
      ],
      overflow: false,
      overPace: false,
      bill: null,
    });
  });

  it('marks RM111 over the pace and RM441 past twice it, with a full tile', () => {
    const tiles = november(sen(110), [
      spend(noonKL('2026-11-10'), 111, 'food'),
      spend(noonKL('2026-11-11'), 441, 'shop'),
    ]);
    const ten = tileOn(tiles, '2026-11-10');
    const eleven = tileOn(tiles, '2026-11-11');
    expect(ten.kind === 'counted' && [ten.overPace, ten.overflow]).toEqual([true, false]);
    expect(eleven.kind === 'counted' && [eleven.overPace, eleven.overflow, eleven.bands[0]!.height]).toEqual([
      true,
      true,
      1,
    ]);
  });

  it('puts a due bill with its category look on its day and drops a paid one', () => {
    const tiles = november(sen(110), []);
    expect(tileOn(tiles, '2026-11-28')).toEqual({
      kind: 'ahead',
      day: '2026-11-28',
      date: 28,
      bill: { bill: netflix, icon: 'play-box', color: '#A98CF5' },
    });
    expect(tileOn(tiles, '2026-11-20')).toMatchObject({ kind: 'counted', bill: null, spentMinor: 0 });
  });

  it('files a payment under the day of the calendar it is read in', () => {
    const late = spend('2026-11-05T20:00:00Z', 50, 'food');
    const inKL = budgetCalendar({ month: '2026-11', throughDay: 26, spend: [late], categoriesById, paceMinor: sen(110), bills: [], calendar: KL });
    const inLA = budgetCalendar({ month: '2026-11', throughDay: 26, spend: [late], categoriesById, paceMinor: sen(110), bills: [], calendar: LA });
    expect(tileOn(inKL, '2026-11-06')).toMatchObject({ spentMinor: sen(50) });
    expect(tileOn(inLA, '2026-11-05')).toMatchObject({ spentMinor: sen(50) });
  });

  it('fills against the biggest day when there is no pace at all', () => {
    const tiles = november(null, [
      spend(noonKL('2026-11-02'), 40, 'food'),
      spend(noonKL('2026-11-03'), 80, 'food'),
    ]);
    const two = tileOn(tiles, '2026-11-02');
    expect(two.kind === 'counted' && [two.bands[0]!.height, two.overPace, two.overflow]).toEqual([0.5, false, false]);
  });
});

describe('calendarPace', () => {
  const through = '2026-11-26';

  it('is the even pace when a budget sets one', () => {
    expect(
      calendarPace({ evenPaceMinor: sen(110), transactions: [spend(noonKL('2026-11-01'), 900, 'food')], currency: MYR, through, calendar: KL }),
    ).toBe(sen(110));
  });

  it('is the average spend a day over the 30 days to `through` without a budget', () => {
    const transactions = [
      spend(noonKL('2026-10-28'), 300, 'food'),
      spend(noonKL('2026-11-26'), 600, 'shop'),
      spend(noonKL('2026-10-27'), 5000, 'food'),
      spend(noonKL('2026-11-27'), 5000, 'food'),
      spend(noonKL('2026-11-10'), 5000, 'food', { currency: 'USD' as CurrencyCode }),
      spend(noonKL('2026-11-10'), 5000, null, { type: 'income' }),
    ];
    expect(calendarPace({ evenPaceMinor: null, transactions, currency: MYR, through, calendar: KL })).toBe(sen(30));
  });

  it('is null with no budget and nothing spent in the 30 days', () => {
    expect(calendarPace({ evenPaceMinor: null, transactions: [], currency: MYR, through, calendar: KL })).toBeNull();
  });
});

describe('compactAmount', () => {
  it('writes whole money and a k from a thousand', () => {
    expect([sen(0.4), sen(42.5), sen(962), sen(999.6), sen(1234), sen(12_000)].map(compactAmount)).toEqual([
      '0',
      '43',
      '962',
      '1k',
      '1.2k',
      '12k',
    ]);
  });
});

describe('calendarDayLine', () => {
  const tiles = november(sen(110), [spend(noonKL('2026-11-11'), 440.7, 'shop')]);

  it('says how far the day is from the pace', () => {
    expect(calendarDayLine(tileOn(tiles, '2026-11-11'), 5, sen(110), MYR)).toBe('5 payments, RM330.70 over RM110.00 a day');
    expect(calendarDayLine(tileOn(tiles, '2026-11-11'), 1, sen(500), MYR)).toBe('1 payment, RM59.30 under RM500.00 a day');
  });

  it('says Nothing spent, Due, or just the count without a pace', () => {
    expect(calendarDayLine(tileOn(tiles, '2026-11-12'), 0, sen(110), MYR)).toBe('Nothing spent');
    expect(calendarDayLine(tileOn(tiles, '2026-11-28'), 0, sen(110), MYR)).toBe('Due');
    expect(calendarDayLine(tileOn(tiles, '2026-11-27'), 0, sen(110), MYR)).toBe('Nothing spent yet');
    expect(calendarDayLine(tileOn(tiles, '2026-11-11'), 2, null, MYR)).toBe('2 payments');
  });
});
