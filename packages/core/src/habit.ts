/**
 * The daily habit (`docs/redesign/engagement.md` "Core loop"): the chain of days the user showed up,
 * the win-back ladder that picks each evening's notification, and the guesses a manual user taps.
 */
import type { CurrencyCode, HabitRhythm, MinorAmount, RecurringOverride } from '@repo/types';

import { addDays, type Calendar, type DayKey, dayNumber, monthOf, weekday } from './calendar';
import { formatMoney } from './glossary';
import { countsAsSpending } from './ledger';
import { detectRecurring, type FactsTransaction } from './money-month/recurring';
import { merchantKey } from './read-model/merchants';

export const DEFAULT_RHYTHM: HabitRhythm = 'daily';
export const DEFAULT_REMINDER_TIME = '21:00';

/**
 * `remind`: days after a visit that the evening nudge comes. `keep`: the longest gap the chain
 * survives. "Every 2 to 3 days" reminds on the second day and holds through the third.
 */
export const RHYTHMS: Record<HabitRhythm, { label: string; remind: number; keep: number }> = {
  daily: { label: 'Every day', remind: 1, keep: 1 },
  few_days: { label: 'Every 2 to 3 days', remind: 2, keep: 3 },
  weekly: { label: 'Weekly', remind: 7, keep: 7 },
};

/** Days past the rhythm at which each win-back step comes, and after which Moni stops asking. */
export const WIN_BACK = { saved: 1, sleepy: 3, fresh: 7, stop: 14 } as const;

/**
 * Days the user showed up: opened today's summary, logged a transaction themselves, or decided a
 * capture in Review. Moni's own auto-adds and balance fixes do not count. Sorted, each once.
 */
export function habitDays({
  opened,
  transactions,
  proposals,
  calendar,
}: {
  opened: readonly DayKey[];
  transactions: readonly { createdAt: string | null | undefined; autoAdded: boolean; balanceCorrection: boolean }[];
  proposals: readonly { reviewedAt?: string | null }[];
  calendar: Calendar;
}): DayKey[] {
  const days = new Set(opened);
  for (const row of transactions)
    if (row.createdAt && !row.autoAdded && !row.balanceCorrection) days.add(calendar.dayKey(row.createdAt));
  for (const proposal of proposals) if (proposal.reviewedAt) days.add(calendar.dayKey(proposal.reviewedAt));
  return [...days].sort();
}

/** `opened` with `today` added, newest `kept` only: what the summary writes back when it opens. */
export function withOpenedDay(opened: readonly DayKey[], today: DayKey, kept: number): DayKey[] {
  return [...new Set([...opened, today])].sort().slice(-kept);
}

export type HabitChain = {
  /** Days in the current chain; 0 once it broke or before the first. */
  days: number;
  /** The newest day the user showed up, up to today. */
  lastDay: DayKey | null;
  doneToday: boolean;
  /** Held only by this month's one pause: "Moni saved your chain". */
  saved: boolean;
  /** Days since `lastDay` beyond what the rhythm allows; 0 while on rhythm. */
  overdue: number;
};

/**
 * The chain as of `today`. A gap no longer than the rhythm keeps it; one gap a day longer is
 * paused over once per calendar month (the month of the missed day); anything longer starts over.
 */
export function habitChain(days: readonly DayKey[], rhythm: HabitRhythm, today: DayKey): HabitChain {
  const { keep } = RHYTHMS[rhythm];
  const past = [...new Set(days)].filter((day) => day <= today).sort();
  const paused = new Set<string>();
  const pauseFree = (missed: DayKey) => !paused.has(monthOf(missed));
  let count = 0;
  let previous: DayKey | null = null;
  for (const day of past) {
    const gap: number = previous ? dayNumber(day) - dayNumber(previous) : Infinity;
    if (previous && gap <= keep) count += 1;
    else if (previous && gap === keep + 1 && pauseFree(addDays(previous, keep))) {
      paused.add(monthOf(addDays(previous, keep)));
      count += 1;
    } else count = 1;
    previous = day;
  }
  if (!previous) return { days: 0, lastDay: null, doneToday: false, saved: false, overdue: 0 };
  const since = dayNumber(today) - dayNumber(previous);
  const saved = since === keep + 1 && pauseFree(addDays(previous, keep));
  return {
    days: since <= keep || saved ? count : 0,
    lastDay: previous,
    doneToday: since === 0,
    saved,
    overdue: Math.max(0, since - keep),
  };
}

export type EveningKind = 'nudge' | 'saved' | 'sleepy' | 'fresh';

/**
 * The one notification for `day`'s evening, if any, given the days the user showed up before it.
 * The nudge comes when the rhythm is due; then "Moni saved your chain" a day past it, a sleepy
 * Moni at 3, a fresh start at 7, and nothing after. A user who never showed up is nudged on rhythm
 * from `since`, the day reminders were first planned.
 */
export function eveningKind(
  days: readonly DayKey[],
  rhythm: HabitRhythm,
  day: DayKey,
  since: DayKey,
): EveningKind | null {
  const { remind, keep } = RHYTHMS[rhythm];
  const chain = habitChain(days, rhythm, day);
  if (!chain.lastDay) return (dayNumber(day) - dayNumber(since)) % remind === 0 ? 'nudge' : null;
  const gap = dayNumber(day) - dayNumber(chain.lastDay);
  if (gap === remind) return 'nudge';
  const overdue = gap - keep;
  if (overdue === WIN_BACK.saved) return chain.saved ? 'saved' : 'nudge';
  if (overdue === WIN_BACK.sleepy) return 'sleepy';
  if (overdue === WIN_BACK.fresh) return 'fresh';
  return null;
}

/** Evenings from `today` through `days` ahead that get a notification, if the user does nothing. */
export function eveningPlan(
  shownUp: readonly DayKey[],
  rhythm: HabitRhythm,
  today: DayKey,
  ahead: number,
): { day: DayKey; kind: EveningKind }[] {
  return Array.from({ length: ahead }, (_, i) => addDays(today, i)).flatMap((day) => {
    const kind = eveningKind(shownUp, rhythm, day, today);
    return kind ? [{ day, kind }] : [];
  });
}

/** Home's fresh-start card: Moni stopped asking, and this lapse's card was not closed yet. */
export function showsFreshStart(chain: HabitChain, seenFor: DayKey | null | undefined): boolean {
  return chain.lastDay !== null && chain.overdue >= WIN_BACK.stop && seenFor !== chain.lastDay;
}

/** "21:00" as seconds past midnight. */
export function reminderSeconds(time: string): number {
  const [hours, minutes] = time.split(':').map(Number) as [number, number];
  return hours * 3600 + minutes * 60;
}

export type HabitGuess = {
  key: string;
  label: string;
  amountMinor: MinorAmount;
  currency: CurrencyCode;
  categoryId: string | null;
  walletId: string;
  /** Why Moni thinks so: "like most weekdays", "like most Fridays", "due today". */
  reason: string;
};

type GuessRow = FactsTransaction & { categoryId: string | null };

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const LOOK_BACK_DAYS = 28;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
}

/**
 * What a manual user probably spent on `day` and has not logged yet, at most `limit`: a merchant
 * on most of the last 2 weeks' weekdays, or on 3 of the last 4 same weekdays, then a recurring
 * payment (`detectRecurring`) due that day. Most frequent first, in `currency` only.
 */
export function habitGuesses({
  transactions,
  overrides,
  day,
  currency,
  calendar,
  limit = 3,
}: {
  transactions: readonly GuessRow[];
  overrides: readonly RecurringOverride[];
  day: DayKey;
  currency: string;
  calendar: Calendar;
  limit?: number;
}): HabitGuess[] {
  const today = dayNumber(day);
  const rows = transactions.filter((row) => row.currency === currency && row.type === 'expense' && countsAsSpending(row));
  const byMerchant = new Map<string, { day: number; row: GuessRow }[]>();
  const loggedToday = new Set<string>();
  for (const row of rows) {
    const key = merchantKey(row.merchant);
    if (!key) continue;
    const at = calendar.dayNumber(row.transactionDate);
    if (at === today) loggedToday.add(key);
    if (at >= today || at < today - LOOK_BACK_DAYS) continue;
    byMerchant.set(key, [...(byMerchant.get(key) ?? []), { day: at, row }]);
  }

  const isWorkday = (n: number) => n % 7 !== 3 && n % 7 !== 2;
  const guesses: { guess: HabitGuess; weight: number }[] = [];
  const guess = (key: string, seen: { day: number; row: GuessRow }[], reason: string) => {
    const latest = seen.reduce((a, b) => (b.day > a.day ? b : a));
    guesses.push({
      guess: {
        key,
        label: latest.row.merchant!.trim(),
        amountMinor: median(seen.map((s) => Number(s.row.amountMinor))) as MinorAmount,
        currency: latest.row.currency as CurrencyCode,
        categoryId: latest.row.categoryId,
        walletId: latest.row.walletId,
        reason,
      },
      weight: new Set(seen.map((s) => s.day)).size,
    });
  };
  for (const [key, seen] of byMerchant) {
    if (loggedToday.has(key)) continue;
    const seenDays = new Set(seen.map((s) => s.day));
    const workdays = Array.from({ length: 14 }, (_, i) => today - 1 - i).filter(isWorkday);
    const sameWeekday = [7, 14, 21, 28].map((back) => today - back);
    if (isWorkday(today) && workdays.filter((n) => seenDays.has(n)).length * 2 > workdays.length)
      guess(key, seen, 'like most weekdays');
    else if (sameWeekday.filter((n) => seenDays.has(n)).length >= 3)
      guess(key, seen.filter((s) => (today - s.day) % 7 === 0), `like most ${WEEKDAYS[weekday(day)]}s`);
  }

  const noon = calendar.wallTime(day, 12 * 3600);
  for (const series of detectRecurring(rows, overrides, noon, calendar)) {
    const key = series.key.split('|')[2]!;
    if (series.type !== 'expense' || series.nextExpectedDay !== today || loggedToday.has(key)) continue;
    if (guesses.some((g) => g.guess.key === key)) continue;
    const latest = rows
      .filter((row) => merchantKey(row.merchant) === key)
      .reduce((a, b) => (b.transactionDate > a.transactionDate ? b : a));
    guesses.push({
      guess: {
        key,
        label: series.label,
        amountMinor: series.expectedAmountMinor,
        currency: series.currency as CurrencyCode,
        categoryId: latest.categoryId,
        walletId: latest.walletId,
        reason: 'due today',
      },
      weight: 0,
    });
  }
  return guesses
    .sort((a, b) => b.weight - a.weight || a.guess.label.localeCompare(b.guess.label))
    .slice(0, limit)
    .map((g) => g.guess);
}

/** "RM12" for whole amounts, "RM4.50" otherwise. */
export function guessAmount(guess: Pick<HabitGuess, 'amountMinor' | 'currency'>): string {
  return formatMoney(guess.amountMinor, guess.currency, { whole: Number(guess.amountMinor) % 100 === 0 });
}

export type EveningFacts =
  | { linked: true; spentMinor: number; currency: string; topCategory: string | null; toReview: number }
  | { linked: true; spentMinor: null }
  | { linked: false; guesses: readonly HabitGuess[] };

/** The evening notification's words. `facts` are today's, or `spentMinor: null` for a later evening. */
export function eveningWords(
  kind: EveningKind,
  day: DayKey,
  chain: Pick<HabitChain, 'days'> & { missed: number },
  facts: EveningFacts,
): { title: string; body: string } {
  switch (kind) {
    case 'saved':
      return {
        title: 'Moni saved your chain',
        body: `One missed day a month is on Moni. Open today to keep your ${chain.days} ${chain.days === 1 ? 'day' : 'days'} going.`,
      };
    case 'sleepy':
      return {
        title: 'Moni dozed off',
        body: `${chain.missed} days to catch up, about ${chain.missed + 1} minutes.`,
      };
    case 'fresh':
      return { title: 'A fresh start', body: 'Catch up on the last 2 days and your chain starts again.' };
    case 'nudge':
      break;
  }
  const name = WEEKDAYS[weekday(day)]!;
  if (!facts.linked) {
    const first = facts.guesses[0];
    return {
      title: 'Anything to add today?',
      body: first ? `${first.label}, about ${guessAmount(first)}, ${first.reason}?` : 'Type what you spent, or see today.',
    };
  }
  if (facts.spentMinor === null) return { title: `Your ${name} in Moni`, body: "See today's spending and what Moni caught." };
  const top = facts.spentMinor > 0 && facts.topCategory ? `${facts.topCategory} on top.` : facts.spentMinor > 0 ? '' : 'Nothing spent yet.';
  const review = facts.toReview > 0 ? `${facts.toReview} to review.` : '';
  return {
    title: `Your ${name}: ${formatMoney(facts.spentMinor, facts.currency)}`,
    body: [top, review].filter(Boolean).join(' ') || 'See today in Moni.',
  };
}

/** The chain line on the summary: "12 days in a row", or what starts one. */
export function chainLine(chain: Pick<HabitChain, 'days'>, rhythm: HabitRhythm): string {
  if (chain.days === 0) return 'Today starts your chain';
  const unit = rhythm === 'daily' ? `${chain.days === 1 ? 'day' : 'days'} in a row` : `${chain.days === 1 ? 'day' : 'days'} on rhythm`;
  return `${chain.days} ${unit}`;
}
