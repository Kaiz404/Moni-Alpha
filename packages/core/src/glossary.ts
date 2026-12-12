/** The words and numbers docs/redesign/glossary.md fixes: money, days, due phrases, months, chart ticks. */
import { decimalToMinor, minorToNumber, type MinorAmount } from '@repo/types';

import {
  addDays,
  dayOfMonth,
  daysBetween,
  monthOf,
  monthsBetween,
  weekday,
  type Calendar,
  type DayKey,
  type Instant,
  type MonthKey,
} from './calendar';
import type { ChartRange } from './chart-range';
import { currencyInfo } from './currencies';

const MINUS = '−';

/**
 * The symbol money prints with, from the shared currency table: "RM", "US$", "₺"; the code for a
 * currency with no symbol of its own. A dollar always names its country (owner, 21 Nov 2026).
 */
export function currencySymbol(currency: string): string {
  return currencyInfo(currency).symbol;
}

/** How many decimals an amount in `currency` is typed and written with: 0 for yen, won or pesos, else 2. */
export function currencyDecimals(currency: string): 0 | 2 {
  return currencyInfo(currency).decimals;
}

/** Minor units in the smallest amount a field types: 100 in yen, 1 in ringgit. */
export function typedUnitMinor(currency: string): number {
  return currencyDecimals(currency) === 0 ? 100 : 1;
}

/** An empty amount field's placeholder: "0.00", or "0" in yen. */
export function amountPlaceholder(currency: string): string {
  return currencyDecimals(currency) === 0 ? '0' : '0.00';
}

/**
 * Text typed into an amount field, kept up to the point for a currency with no decimals: "1234.5"
 * in yen is "1234.", so digits typed after a point never join the number.
 */
export function fitTypedAmount(text: string, currency: string): string {
  if (currencyDecimals(currency) === 2) return text;
  const point = text.indexOf('.');
  return point === -1 ? text : text.slice(0, point + 1);
}

/**
 * Typed amount text as a decimal `decimalToMinor` reads: "99,5" is "99.5", "1,234" is "1234",
 * "1.234,50" is "1234.50", "−12." is "-12". The decimal mark is the last separator when it is a
 * point, or a comma with at most two digits after it; every other separator groups three digits,
 * and text grouped any other way comes back as typed, which `decimalToMinor` refuses. `partial`
 * keeps a mark typed last ("99," is "99."), for a field that rewrites its text as the user types.
 */
export function typedDecimal(text: string, { partial = false }: { partial?: boolean } = {}): string {
  const sign = /^\s*[-−]/.test(text) ? '-' : '';
  const body = text.replace(/[^\d.,]/g, '');
  const last = Math.max(body.lastIndexOf('.'), body.lastIndexOf(','));
  const mark = last !== -1 && (body[last] === '.' || body.length - last - 1 <= 2) ? last : -1;
  const grouped = mark === -1 ? body : body.slice(0, mark);
  if (!/^\d{0,3}([.,]\d{3})*$|^\d*$/.test(grouped)) return `${sign}${body}`;
  const whole = grouped.replace(/[.,]/g, '');
  const fraction = mark === -1 ? '' : body.slice(mark + 1);
  if (fraction) return `${sign}${whole || '0'}.${fraction}`;
  return `${sign}${whole}${partial && mark !== -1 ? '.' : ''}`;
}

/**
 * Typed amount text in minor units, or null while it is empty, unreadable, has more decimals than
 * the currency ("12.50" or "1,5" in yen), is zero or negative without `allowZero` or `signed`, or
 * reaches `max`. Reads a decimal comma, grouping and U+2212 as `typedDecimal` does.
 */
export function parseTypedAmount(
  text: string,
  currency: string,
  { signed = false, allowZero = false, max }: { signed?: boolean; allowZero?: boolean; max?: number } = {},
): MinorAmount | null {
  const decimal = typedDecimal(text);
  if (!/\d/.test(decimal) || (decimal.split('.')[1]?.length ?? 0) > currencyDecimals(currency)) return null;
  let minor: MinorAmount;
  try {
    minor = decimalToMinor(decimal);
  } catch {
    return null;
  }
  if (minor < 0 && !signed) return null;
  if (minor === 0 && !allowZero) return null;
  if (max !== undefined && Math.abs(minor) >= max) return null;
  return minor;
}

/** A stored amount as an amount field's text: "1234.50", or "1234" in yen, rounded as `formatMoney` shows it. */
export function amountDraft(amount: MinorAmount | number, currency: string): string {
  const value = minorToNumber(amount);
  if (currencyDecimals(currency) === 2) return value.toFixed(2);
  const whole = Math.sign(value) * Math.round(Math.abs(value));
  return String(whole || 0);
}

/**
 * Glossary money: symbol with no space, or a code and a space ("CHF 1,234.00"), thousands commas,
 * U+2212 for negatives, and the currency's decimals ("RM96.50", "¥1,234") everywhere money is
 * written (rule C8, #235).
 */
export function formatMoney(amount: MinorAmount | number, currency: string): string {
  return money(minorToNumber(amount), currency, currencyDecimals(currency));
}

/**
 * Money with no decimals, rounded toward zero: a chart axis label or a map pin, where the figure marks
 * a scale rather than states an amount, or an amount that is already whole.
 */
export function axisMoney(amount: MinorAmount | number, currency: string): string {
  return money(Math.trunc(minorToNumber(amount)), currency, 0);
}

function money(value: number, currency: string, decimals: number): string {
  const digits = Math.abs(value).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  const sign = value < 0 && /[1-9]/.test(digits) ? MINUS : '';
  const { code, symbol } = currencyInfo(currency);
  return `${sign}${symbol}${symbol && symbol === code ? ' ' : ''}${digits}`;
}

export type MoneyDirection = 'expense' | 'income' | 'transfer';

/** U+2212 for an expense, a plus for income, nothing for a transfer. */
export function moneySign(direction: MoneyDirection): string {
  return direction === 'expense' ? MINUS : direction === 'income' ? '+' : '';
}

/** A transaction amount: U+2212 for expenses, a plus for income, transfers unsigned. */
export function formatSignedMoney(
  direction: MoneyDirection,
  amount: MinorAmount | number,
  currency: string,
): string {
  return `${moneySign(direction)}${formatMoney(Math.abs(Number(amount)), currency)}`;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** "October". */
export function monthName(month: MonthKey): string {
  return MONTH_NAMES[Number(month.slice(5, 7)) - 1] ?? '';
}

/** "Oct"; September is "Sep". */
export function monthShort(month: MonthKey): string {
  return monthName(month).slice(0, 3);
}

/** "Fri". */
export function weekdayShort(day: DayKey): string {
  return WEEKDAYS[weekday(day)] ?? '';
}

/** "16 Oct", or "16 Oct 2025" `withYear`. */
export function shortDate(day: DayKey, withYear = false): string {
  const label = `${dayOfMonth(day)} ${monthShort(monthOf(day))}`;
  return withYear ? `${label} ${day.slice(0, 4)}` : label;
}

/** "Fri 16 Oct", with the year only outside `today`'s: "Tue 14 Oct 2025". */
export function dateLabel(day: DayKey, today: DayKey): string {
  const label = `${weekdayShort(day)} ${shortDate(day)}`;
  return day.slice(0, 4) === today.slice(0, 4) ? label : `${label} ${day.slice(0, 4)}`;
}

function relativeDay(day: DayKey, today: DayKey): 'Today' | 'Yesterday' | null {
  const days = daysBetween(day, today);
  return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : null;
}

/** "Today", "Yesterday", or the date. */
export function dayLabel(day: DayKey, today: DayKey): string {
  return relativeDay(day, today) ?? dateLabel(day, today);
}

/**
 * How long ago a past day was, beside its date: "3 days ago", "2 weeks ago", "5 months ago".
 * Null for today and yesterday, which the date already says, and for a day still to come.
 */
export function daysAgo(day: DayKey, today: DayKey): string | null {
  const days = daysBetween(day, today);
  if (days < 2) return null;
  const [count, unit] =
    days < 7
      ? [days, 'day']
      : days < 30
        ? [Math.floor(days / 7), 'week']
        : days < 365
          ? [Math.floor(days / 30), 'month']
          : [Math.floor(days / 365), 'year'];
  return `${count} ${unit}${count === 1 ? '' : 's'} ago`;
}

/** "Wednesday, 14 Oct": the Home and Today header's date, in the calendar's zone. */
export function headerDate(at: Date, calendar: Pick<Calendar, 'zone'>): string {
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-GB', { timeZone: calendar.zone, ...options }).format(at);
  return `${part({ weekday: 'long' })}, ${part({ day: 'numeric' })} ${part({ month: 'short' })}`;
}

/** "9:00 pm" from a 24-hour hour and minute: the one 12-hour clock every screen reads, lowercase with a space. */
export function clockWords(hours: number, minutes: number): string {
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'am' : 'pm'}`;
}

const clockFormats = new Map<string, Intl.DateTimeFormat>();

/** "2:05 pm": the time of an instant on the calendar's clock; empty for a row with no time yet. */
export function clockTime(at: Instant, calendar: Pick<Calendar, 'zone'>): string {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return '';
  let format = clockFormats.get(calendar.zone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone: calendar.zone,
      hour: 'numeric',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    clockFormats.set(calendar.zone, format);
  }
  const parts = format.formatToParts(date);
  const part = (type: string) => Number(parts.find((each) => each.type === type)?.value);
  return clockWords(part('hour'), part('minute'));
}

/** A day group's heading: "Today, Wed 14 Oct", or the date alone. */
export function dayHeading(day: DayKey, today: DayKey): string {
  const relative = relativeDay(day, today);
  return relative ? `${relative}, ${dateLabel(day, today)}` : dateLabel(day, today);
}

/** "today", "tomorrow", or "on Fri 16 Oct"; a past day reads "today". */
export function dueWhen(due: DayKey, today: DayKey): string {
  const days = daysBetween(today, due);
  return days <= 0 ? 'today' : days === 1 ? 'tomorrow' : `on ${dateLabel(due, today)}`;
}

/** "In 6 days", "Tomorrow", "Today", "2 days late". */
export function dueWords(daysLeft: number): string {
  if (daysLeft > 1) return `In ${daysLeft} days`;
  if (daysLeft === 1) return 'Tomorrow';
  if (daysLeft === 0) return 'Today';
  return daysLeft === -1 ? '1 day late' : `${-daysLeft} days late`;
}

/** An x-axis date label, anchored to day `day` of the chart's day index. */
export type ChartTick = { day: number; label: string };

type Scheme = (day: DayKey) => string | null;

const SCHEMES: Record<Exclude<ChartRange, 'all'> | 'years', Scheme> = {
  '7d': (day) => weekdayShort(day),
  '30d': (day) => (weekday(day) === 1 ? shortDate(day) : null),
  '1m': (day) => {
    const date = dayOfMonth(day);
    if (date === 1) return shortDate(day);
    return (date - 1) % 7 === 0 ? String(date) : null;
  },
  '90d': (day) => (dayOfMonth(day) === 1 ? monthShort(monthOf(day)) : null),
  '1y': (day) => {
    const month = Number(day.slice(5, 7)) - 1;
    if (dayOfMonth(day) !== 1 || month % 3 !== 0) return null;
    return month === 0 ? `Jan ${day.slice(0, 4)}` : monthShort(monthOf(day));
  },
  years: (day) => (day.slice(5) === '01-01' ? day.slice(0, 4) : null),
};

function wholeMonthsApart(from: DayKey, to: DayKey): number {
  const months = monthsBetween(monthOf(from), monthOf(to));
  return dayOfMonth(to) < dayOfMonth(from) ? months - 1 : months;
}

/**
 * The date ticks a range shows over days `first` to `last` of an index that starts on `firstDay`
 * (tokens.md Charts). There is no first-day tick, since the range chip already says the span. The
 * chart adds Today itself and hides any tick too close to it.
 */
export function chartTicks({
  range,
  firstDay,
  first,
  last,
}: {
  range: ChartRange;
  firstDay: DayKey;
  first: number;
  last: number;
}): ChartTick[] {
  const short =
    range === 'all' && wholeMonthsApart(addDays(firstDay, first), addDays(firstDay, last)) < 13;
  const scheme = SCHEMES[range === 'all' ? (short ? '1y' : 'years') : range];
  const ticks: ChartTick[] = [];
  for (let day = Math.max(first, 0); day <= last; day++) {
    const label = scheme(addDays(firstDay, day));
    if (label !== null) ticks.push({ day, label });
  }
  return ticks;
}
