import type { MinorAmount } from '@repo/types';

import { createCalendar, type HabitGuess } from '@repo/core';

import { eveningNotifications } from '../evening-plan';

const KL = createCalendar('Asia/Kuala_Lumpur');
const lunch: HabitGuess = {
  key: 'lunch',
  label: 'Lunch',
  amountMinor: 1200 as MinorAmount,
  currency: 'MYR',
  categoryId: 'food',
  walletId: 'cash',
  reason: 'like most weekdays',
};
const coffee: HabitGuess = { ...lunch, key: 'coffee', label: 'Coffee', amountMinor: 800 as MinorAmount };
const today = { spentMinor: 4670, currency: 'MYR', topCategory: 'Food', toReview: 3, firstProposalId: 'p1' };

function plan(over: Partial<Parameters<typeof eveningNotifications>[0]> = {}) {
  return eveningNotifications({
    days: ['2026-10-13'],
    rhythm: 'daily',
    reminderTime: '21:00',
    now: new Date('2026-10-14T18:00:00+08:00'),
    calendar: KL,
    linked: true,
    today,
    guessesFor: () => [lunch, coffee],
    ...over,
  });
}

describe('eveningNotifications', () => {
  it('reads a linked user tonight at their time, with Review and See today', () => {
    const [tonight] = plan();
    expect(tonight).toMatchObject({
      id: 'evening:2026-10-14',
      title: 'Your Wednesday: RM46.70',
      body: 'Food on top. 3 to review.',
      actions: [
        { id: 'review', title: 'Review 3', opens: true },
        { id: 'today', title: 'See today', opens: true },
      ],
      data: { kind: 'evening', day: '2026-10-14', evening: 'nudge', proposalId: 'p1' },
    });
    expect(tonight!.at.toISOString()).toBe('2026-10-14T13:00:00.000Z');
  });

  it('follows the ladder on the evenings after, one a day', () => {
    expect(plan().map((n) => [n.data.day, n.data.evening, n.title])).toEqual([
      ['2026-10-14', 'nudge', 'Your Wednesday: RM46.70'],
      ['2026-10-15', 'saved', 'Moni saved your chain'],
      ['2026-10-17', 'sleepy', 'Moni dozed off'],
      ['2026-10-21', 'fresh', 'A fresh start'],
    ]);
  });

  it('gives a manual user two guesses and a typed reply', () => {
    const [tonight] = plan({ linked: false });
    expect(tonight!.body).toBe('Lunch, about RM12, like most weekdays?');
    expect(tonight!.actions.map((a) => a.title)).toEqual(['Yes, lunch RM12', 'Coffee RM8', 'Type it']);
    expect(tonight!.data.guesses.map((g) => g.key)).toEqual(['lunch', 'coffee']);
  });

  it('leaves tonight out once the time has passed', () => {
    expect(plan({ now: new Date('2026-10-14T21:30:00+08:00') })[0]!.data.day).toBe('2026-10-15');
  });
});
