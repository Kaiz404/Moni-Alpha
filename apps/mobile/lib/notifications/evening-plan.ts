import type { HabitRhythm } from '@repo/types';

import {
  dayNumber,
  eveningPlan,
  eveningWords,
  guessAmount,
  habitChain,
  reminderSeconds,
  type Calendar,
  type DayKey,
  type EveningKind,
  type HabitGuess,
} from '@repo/core';

/** Evenings planned ahead; each app open and each capture plans them again. */
export const EVENING_AHEAD_DAYS = 15;
export const EVENING_ID_PREFIX = 'evening:';

export type EveningAction = {
  id: string;
  title: string;
  /** Opens Moni; otherwise the tap runs in the background. */
  opens: boolean;
  /** Android's inline reply: a typed line instead of a tap. */
  reply?: { placeholder: string; submit: string };
};

export type EveningData = {
  kind: 'evening';
  day: DayKey;
  evening: EveningKind;
  at: string;
  guesses: HabitGuess[];
  /** The first capture waiting in Review, for Review N. */
  proposalId: string | null;
};

export type EveningNotification = {
  id: string;
  at: Date;
  title: string;
  body: string;
  actions: EveningAction[];
  data: EveningData;
};

export type TodayFacts = {
  spentMinor: number;
  currency: string;
  topCategory: string | null;
  toReview: number;
  firstProposalId: string | null;
};

/** "Yes, lunch RM12" for the first guess, "Coffee RM8" after it. */
export function guessTitle(guess: HabitGuess, first: boolean): string {
  return first ? `Yes, ${guess.label.toLowerCase()} ${guessAmount(guess)}` : `${guess.label} ${guessAmount(guess)}`;
}

/** A manual user's actions: two guesses and, on Android, a typed reply (three actions at most). */
export function manualActions(guesses: readonly HabitGuess[]): EveningAction[] {
  return [
    ...guesses.slice(0, 2).map((guess, i) => ({ id: `guess:${guess.key}`, title: guessTitle(guess, i === 0), opens: false })),
    { id: 'reply', title: 'Type it', opens: false, reply: { placeholder: 'Teh tarik 4.50', submit: 'Add' } },
  ];
}

/**
 * The evening notifications to have scheduled, one an evening at the user's time, from tonight on.
 * Tonight's linked nudge reads today's figures; later evenings cannot know theirs yet.
 */
export function eveningNotifications({
  days,
  rhythm,
  reminderTime,
  now,
  calendar,
  linked,
  today,
  guessesFor,
}: {
  days: readonly DayKey[];
  rhythm: HabitRhythm;
  reminderTime: string;
  now: Date;
  calendar: Calendar;
  linked: boolean;
  today: TodayFacts;
  guessesFor: (day: DayKey) => HabitGuess[];
}): EveningNotification[] {
  const todayKey = calendar.dayKey(now);
  return eveningPlan(days, rhythm, todayKey, EVENING_AHEAD_DAYS).flatMap(({ day, kind }) => {
    const at = calendar.wallTime(day, reminderSeconds(reminderTime));
    if (at <= now) return [];
    const chain = habitChain(days, rhythm, day);
    const missed = chain.lastDay ? dayNumber(day) - dayNumber(chain.lastDay) - 1 : 0;
    const isToday = day === todayKey;
    const guesses = !linked && kind === 'nudge' ? guessesFor(day) : [];
    const words = eveningWords(
      kind,
      day,
      { days: chain.days, missed },
      linked ? (isToday ? { linked: true, ...today } : { linked: true, spentMinor: null }) : { linked: false, guesses },
    );
    const actions: EveningAction[] =
      kind !== 'nudge'
        ? [{ id: 'today', title: kind === 'fresh' ? 'Catch up' : 'See today', opens: true }]
        : linked
          ? [
              ...(isToday && today.toReview > 0 ? [{ id: 'review', title: `Review ${today.toReview}`, opens: true }] : []),
              { id: 'today', title: 'See today', opens: true },
            ]
          : manualActions(guesses);
    return [
      {
        id: `${EVENING_ID_PREFIX}${day}`,
        at,
        ...words,
        actions,
        data: {
          kind: 'evening',
          day,
          evening: kind,
          at: at.toISOString(),
          guesses: guesses.slice(0, 2),
          proposalId: isToday ? today.firstProposalId : null,
        },
      },
    ];
  });
}
