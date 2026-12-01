import { describe, expect, it } from 'vitest';
import type { MinorAmount } from '@repo/types';

import { createCalendar } from '../calendar';
import {
  chainLine,
  eveningKind,
  eveningPlan,
  eveningWords,
  habitChain,
  habitDays,
  habitGuesses,
  showsFreshStart,
  withOpenedDay,
} from '../habit';
import { tx } from '../money-month/__tests__/facts-rows';

const KL = createCalendar('Asia/Kuala_Lumpur');
const LA = createCalendar('America/Los_Angeles');

describe('habitDays', () => {
  const rows = {
    opened: ['2026-10-10'],
    transactions: [
      { createdAt: '2026-10-11T15:30:00Z', autoAdded: false, balanceCorrection: false },
      { createdAt: '2026-10-12T03:00:00Z', autoAdded: true, balanceCorrection: false },
      { createdAt: '2026-10-12T04:00:00Z', autoAdded: false, balanceCorrection: true },
    ],
    proposals: [{ reviewedAt: '2026-10-13T02:00:00Z' }, { reviewedAt: null }],
  };

  it('counts opens, own logs and reviews, never auto-adds or balance fixes', () => {
    expect(habitDays({ ...rows, calendar: KL })).toEqual(['2026-10-10', '2026-10-11', '2026-10-13']);
  });

  it('reads each instant in the zone given', () => {
    expect(habitDays({ ...rows, calendar: LA })).toEqual(['2026-10-10', '2026-10-11', '2026-10-12']);
  });

  it('keeps the newest opens when the summary writes today back', () => {
    expect(withOpenedDay(['2026-10-01', '2026-10-03', '2026-10-02'], '2026-10-03', 2)).toEqual(['2026-10-02', '2026-10-03']);
  });
});

describe('habitChain', () => {
  it('counts a daily run through today', () => {
    expect(habitChain(['2026-10-12', '2026-10-13', '2026-10-14'], 'daily', '2026-10-14')).toEqual({
      days: 3,
      lastDay: '2026-10-14',
      doneToday: true,
      saved: false,
      overdue: 0,
    });
  });

  it('still holds the evening after the last visit', () => {
    expect(habitChain(['2026-10-12', '2026-10-13'], 'daily', '2026-10-14').days).toBe(2);
  });

  it('pauses over one missed day a month instead of breaking', () => {
    const chain = habitChain(['2026-10-10', '2026-10-11', '2026-10-13', '2026-10-14'], 'daily', '2026-10-14');
    expect(chain.days).toBe(4);
  });

  it('breaks on a second missed day in the same month', () => {
    const chain = habitChain(['2026-10-10', '2026-10-12', '2026-10-14'], 'daily', '2026-10-14');
    expect(chain.days).toBe(1);
  });

  it('gives each month its own pause', () => {
    const chain = habitChain(['2026-09-28', '2026-09-30', '2026-10-01', '2026-10-03'], 'daily', '2026-10-03');
    expect(chain.days).toBe(4);
  });

  it('says Moni saved the chain on the day after a missed one', () => {
    expect(habitChain(['2026-10-11', '2026-10-12'], 'daily', '2026-10-14')).toEqual({
      days: 2,
      lastDay: '2026-10-12',
      doneToday: false,
      saved: true,
      overdue: 1,
    });
  });

  it('is gone two missed days on', () => {
    expect(habitChain(['2026-10-11', '2026-10-12'], 'daily', '2026-10-15')).toMatchObject({ days: 0, overdue: 2, saved: false });
  });

  it('lets every 2 to 3 days skip two days and weekly skip six', () => {
    expect(habitChain(['2026-10-01', '2026-10-04', '2026-10-07'], 'few_days', '2026-10-10').days).toBe(3);
    expect(habitChain(['2026-10-01', '2026-10-08'], 'weekly', '2026-10-15').days).toBe(2);
    expect(habitChain(['2026-10-01', '2026-10-05'], 'few_days', '2026-10-05').days).toBe(2);
    expect(habitChain(['2026-10-01', '2026-10-06'], 'few_days', '2026-10-06').days).toBe(1);
  });

  it('ignores days after today and starts empty', () => {
    expect(habitChain(['2026-10-20'], 'daily', '2026-10-14')).toEqual({ days: 0, lastDay: null, doneToday: false, saved: false, overdue: 0 });
  });
});

describe('the win-back ladder', () => {
  const run = ['2026-10-01', '2026-10-02'];

  it('sends one notification a day: nudge, saved, sleepy, fresh start, then nothing', () => {
    expect(eveningPlan(run, 'daily', '2026-10-02', 20)).toEqual([
      { day: '2026-10-03', kind: 'nudge' },
      { day: '2026-10-04', kind: 'saved' },
      { day: '2026-10-06', kind: 'sleepy' },
      { day: '2026-10-10', kind: 'fresh' },
    ]);
  });

  it('nudges instead of saving once the month pause is spent', () => {
    expect(eveningKind(['2026-10-01', '2026-10-03'], 'daily', '2026-10-05', '2026-10-03')).toBe('nudge');
  });

  it('follows the rhythm before the ladder starts', () => {
    expect(eveningPlan(['2026-10-01'], 'few_days', '2026-10-01', 6)).toEqual([
      { day: '2026-10-03', kind: 'nudge' },
      { day: '2026-10-05', kind: 'saved' },
    ]);
    expect(eveningPlan(['2026-10-01'], 'weekly', '2026-10-02', 9).map((e) => e.kind)).toEqual(['nudge', 'saved']);
  });

  it('nudges a user who never showed up on rhythm from the first plan', () => {
    expect(eveningPlan([], 'few_days', '2026-10-01', 5).map((e) => e.day)).toEqual(['2026-10-01', '2026-10-03', '2026-10-05']);
  });

  it('skips tonight once today counts', () => {
    expect(eveningKind(['2026-10-01', '2026-10-02'], 'daily', '2026-10-02', '2026-10-02')).toBeNull();
  });

  it('shows the fresh-start card from 14 days past the rhythm until it is closed', () => {
    const lapsed = habitChain(['2026-10-01'], 'daily', '2026-10-16');
    expect(showsFreshStart(lapsed, undefined)).toBe(true);
    expect(showsFreshStart(lapsed, '2026-10-01')).toBe(false);
    expect(showsFreshStart(habitChain(['2026-10-01'], 'daily', '2026-10-14'), undefined)).toBe(false);
  });
});

describe('eveningWords', () => {
  const chain = { days: 12, missed: 3 };

  it('reads a linked user their day', () => {
    expect(
      eveningWords('nudge', '2026-10-14', chain, { linked: true, spentMinor: 4670, currency: 'MYR', topCategory: 'Food', toReview: 3 }),
    ).toEqual({ title: 'Your Wednesday: RM46.70', body: 'Food on top. 3 to review.' });
  });

  it('asks a manual user with the first guess', () => {
    const guess = { key: 'lunch', label: 'Lunch', amountMinor: 1200 as MinorAmount, currency: 'MYR', categoryId: null, walletId: 'w', reason: 'like most weekdays' };
    expect(eveningWords('nudge', '2026-10-14', chain, { linked: false, guesses: [guess] })).toEqual({
      title: 'Anything to add today?',
      body: 'Lunch, about RM12, like most weekdays?',
    });
  });

  it('keeps the win-back gentle', () => {
    expect(eveningWords('sleepy', '2026-10-14', chain, { linked: true, spentMinor: null }).body).toBe('3 days to catch up, about 4 minutes.');
    expect(eveningWords('saved', '2026-10-14', chain, { linked: true, spentMinor: null }).title).toBe('Moni saved your chain');
  });

  it('names the chain', () => {
    expect(chainLine({ days: 12 }, 'daily')).toBe('12 days in a row');
    expect(chainLine({ days: 0 }, 'weekly')).toBe('Today starts your chain');
  });
});

describe('habitGuesses', () => {
  const at = (day: string) => `${day}T12:30:00+08:00`;
  const workdays = ['2026-10-01', '2026-10-02', '2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08', '2026-10-09', '2026-10-12', '2026-10-13'];
  const lunches = workdays.map((day) => tx(at(day), 'expense', '12.00', 'Lunch', { categoryId: 'food' }));
  const fridays = ['2026-09-18', '2026-09-25', '2026-10-02', '2026-10-09'].map((day) => tx(at(day), 'expense', '8.00', 'Coffee'));

  it('guesses a merchant from most weekdays, most frequent first', () => {
    expect(habitGuesses({ transactions: [...lunches, ...fridays], overrides: [], day: '2026-10-14', currency: 'MYR', calendar: KL })).toEqual([
      { key: 'lunch', label: 'Lunch', amountMinor: 1200, currency: 'MYR', categoryId: 'food', walletId: 'bank-myr', reason: 'like most weekdays' },
    ]);
  });

  it('guesses a same-weekday habit on that weekday only', () => {
    const friday = habitGuesses({ transactions: fridays, overrides: [], day: '2026-10-16', currency: 'MYR', calendar: KL });
    expect(friday.map((g) => [g.label, g.reason])).toEqual([['Coffee', 'like most Fridays']]);
  });

  it('leaves out what was already logged today', () => {
    const logged = tx(at('2026-10-14'), 'expense', '11.00', 'Lunch');
    expect(habitGuesses({ transactions: [...lunches, logged], overrides: [], day: '2026-10-14', currency: 'MYR', calendar: KL })).toEqual([]);
  });

  it('adds a recurring payment due that day', () => {
    const netflix = ['2026-07-14', '2026-08-14', '2026-09-14'].map((day) => tx(at(day), 'expense', '17.00', 'Netflix'));
    const guesses = habitGuesses({ transactions: netflix, overrides: [], day: '2026-10-14', currency: 'MYR', calendar: KL });
    expect(guesses.map((g) => [g.label, g.amountMinor, g.reason])).toEqual([['Netflix', 1700, 'due today']]);
  });
});
