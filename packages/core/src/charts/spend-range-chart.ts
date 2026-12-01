import { addDays, type MonthKey } from '../calendar';
import type { ChartRange } from '../chart-range';
import { chartTicks, dateLabel, formatMoney, monthName } from '../glossary';
import { spendBucketName, spendBuckets, spendRangeStart, type SpendIndex } from '../read-model/spend-history';
import { niceCeil, type ChartBox, type ChartLabel, type ChartTickMark, type DailyChart, type PaceChart } from './month-charts';

const TODAY_CLEARANCE = 52;
const SIDE = 6;

const RANGE_TITLE: Record<Exclude<ChartRange, '1m'>, string> = {
  '7d': 'Spent in the last 7 days',
  '30d': 'Spent in the last 30 days',
  '90d': 'Spent in the last 90 days',
  '1y': 'Spent in the last year',
  all: 'Spent, all time',
};

/** Home's spent chart title: "Spent in October" on 1M, "Spent in the last 7 days", "Spent, all time". */
export function spentTitle(range: ChartRange, month: MonthKey): string {
  return range === '1m' ? `Spent in ${monthName(month)}` : RANGE_TITLE[range];
}

type RangeInput = {
  index: SpendIndex;
  /** Any range but 1M, which `paceChart` and `dailyChart` draw with the month's budget. */
  range: Exclude<ChartRange, '1m'>;
  currency: string;
  box: ChartBox;
};

/** Days `from` to today across the plot, as data units: day d starts at u = d and ends at u = d + 1. */
function frame({ index, range, box }: RangeInput) {
  const last = index.days - 1;
  const today = addDays(index.firstDay, last);
  const from = spendRangeStart(index, today, range);
  const left = box.axis + SIDE;
  const right = box.width - SIDE;
  const xOf = (u: number) => left + ((right - left) * (u - from)) / (last + 1 - from);
  return { last, today, from, left, right, top: box.top, base: box.height - box.bottom, xOf };
}

/** Money labels top to base, without any above the base that would read the same as zero, as RM0 does when nothing was spent. */
function moneyLabels(rows: { y: number; minor: number }[], currency: string): ChartLabel[] {
  const zero = formatMoney(0, currency, { whole: true });
  return rows
    .map(({ y, minor }) => ({ y, text: formatMoney(minor, currency, { whole: true }), tone: 'meta' as const }))
    .filter((label, at, all) => at === all.length - 1 || label.text !== zero);
}

/** The range's date ticks at `offset` into their day, then Today at `todayX`, with none within 52 px of it. */
function rangeTicks(input: RangeInput, from: number, last: number, xOf: (u: number) => number, offset: number, todayX: number): ChartTickMark[] {
  const marks = chartTicks({ range: input.range, firstDay: input.index.firstDay, first: from, last })
    .map((tick) => ({ x: xOf(tick.day + offset), text: tick.label, today: false }))
    .filter((mark) => Math.abs(mark.x - todayX) >= TODAY_CLEARANCE);
  return [...marks, { x: todayX, text: 'Today', today: true }];
}

/**
 * Pace over a range ending today: the running total since the range's first day, from 0 at its start.
 * No budget or even pace, since a budget belongs to a calendar month. All starts at the first spend.
 */
export function rangePaceChart(input: RangeInput): PaceChart {
  const { index, currency } = input;
  const { last, today, from, left, right, top, base, xOf } = frame(input);
  const shift = index.cumulative[from]!;
  const totals: number[] = [];
  for (let day = from; day <= last; day++) totals.push(index.cumulative[day + 1]! - shift);
  const max = Math.max(niceCeil(totals.at(-1) ?? 0), 1);
  const yOf = (minor: number) => base - ((base - top) * minor) / max;
  const line = [{ x: xOf(from), y: base }, ...totals.map((value, offset) => ({ x: xOf(from + offset + 1), y: yOf(value) }))];
  const end = line.at(-1)!;
  return {
    labels: moneyLabels(
      [
        { y: top, minor: max },
        { y: (top + base) / 2, minor: max / 2 },
        { y: base, minor: 0 },
      ],
      currency,
    ),
    grid: { top, middle: (top + base) / 2, base, left, right },
    budget: null,
    line,
    area: `M${line.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' L')} L${end.x.toFixed(1)},${base} Z`,
    evenPace: null,
    ticks: rangeTicks(input, from, last, xOf, 0, xOf(last + 1)),
    days: totals.map((value, offset) => ({
      day: offset + 1,
      x: xOf(from + offset + 1),
      y: yOf(value),
      date: dateLabel(addDays(index.firstDay, from + offset), today),
      value: formatMoney(value, currency),
    })),
  };
}

/**
 * Daily over a range ending today: one bar per day up to 31 days, then per week, month or year
 * (`spendBuckets`), each as wide as the days it covers. Today's band shows while a bar is a day.
 */
export function rangeDailyChart(input: RangeInput): DailyChart {
  const { index, currency } = input;
  const { last, from, left, right, top, base, xOf } = frame(input);
  const buckets = spendBuckets(index, from);
  const shown: number[] = [];
  for (let bucket = buckets.first; bucket < buckets.values.length; bucket++) shown.push(bucket);
  const dayWidth = (right - left) / (last + 1 - from);
  const max = niceCeil(Math.max(1, ...shown.map((bucket) => buckets.values[bucket]!)));
  const yOf = (minor: number) => base - ((base - top) * minor) / max;
  const centre = (bucket: number) => xOf((buckets.starts[bucket]! + buckets.ends[bucket]! + 1) / 2);
  const bars = shown.map((bucket) => {
    const slot = (buckets.ends[bucket]! - buckets.starts[bucket]! + 1) * dayWidth;
    const width = Math.max(3, Math.min(16, slot * 0.55));
    const value = buckets.values[bucket]!;
    return { x: centre(bucket) - width / 2, width, top: value > 0 ? Math.min(yOf(value), base - 2) : base, overTop: null };
  });
  const lastBucket = shown.at(-1)!;
  return {
    labels: moneyLabels(
      [
        { y: top, minor: max },
        { y: base, minor: 0 },
      ],
      currency,
    ),
    grid: { top, base, left, right },
    bars,
    evenPaceY: null,
    today: buckets.unit === 'day' ? { x: xOf(last), width: dayWidth } : null,
    safe: null,
    ticks: rangeTicks(input, from, last, xOf, 0.5, centre(lastBucket)),
    days: shown.map((bucket, offset) => ({
      day: offset + 1,
      x: centre(bucket),
      y: bars[offset]!.top,
      date: spendBucketName(index, buckets, bucket),
      value: formatMoney(buckets.values[bucket]!, currency),
    })),
  };
}
