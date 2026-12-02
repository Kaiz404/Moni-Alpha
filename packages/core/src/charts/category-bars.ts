import { formatMoney } from '../glossary';
import {
  foldSlices,
  type CategoryBucket,
  type CategorySlice,
} from '../read-model/category-periods';

/** The Spent by category card's plot (tokens.md § Spent by category card). */
const BAR_MAX = 26;
const RADIUS_MAX = 8;
const SEGMENT_GAP = 1.5;
const STUB = 4;
const BREAK_TOP = 24;
const PLAIN_TOP = 14;
const AXIS_ROOM = 24;
const NICE_STEPS = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];

export type BarSegment = { slice: CategorySlice; y: number; height: number };

export type CategoryBar = {
  /** The tap target: the bar's whole slot. */
  slotX: number;
  slotWidth: number;
  x: number;
  width: number;
  /** Top corners only. */
  radius: number;
  top: number;
  /** A bucket with nothing spent: a 4-tall stub, at 60% while still to come. */
  stub: boolean;
  future: boolean;
  /** Bottom to top: the period's biggest category first. */
  segments: BarSegment[];
  /** Over 3 times the next bar: cut by two slashes at `slashY`, its amount above it. */
  broken: { slashY: number; label: string; labelX: number; labelY: number } | null;
};

export type BarLabel = { x: number; y: number; text: string; size: 11 | 12; strong: boolean; future: boolean };

export type CategoryBarChart = {
  width: number;
  height: number;
  axisWidth: number;
  base: number;
  gridlines: { y: number; label: string }[];
  bars: CategoryBar[];
  labels: BarLabel[];
  /** The picked bar's axis capsule. */
  pill: { x: number; y: number; width: number; height: number; text: string } | null;
};

/** About how wide Funnel Display sets `text` at `size`, for the axis column and label clearance. */
function textWidth(text: string, size: number): number {
  return text.length * size * 0.52;
}

/** The largest nice step under the top, in minor units. */
function niceGrid(topMinor: number): number {
  let best = NICE_STEPS[0]! * 100;
  for (const step of NICE_STEPS) if (step * 100 <= topMinor * 0.98) best = step * 100;
  return best;
}

/** Categories by their total over every bucket, biggest first: the stack order of every bar. */
function stackOrder(buckets: readonly CategoryBucket[]): (string | null)[] {
  const totals = new Map<string | null, number>();
  for (const bucket of buckets)
    for (const { categoryId, amountMinor } of bucket.amounts) totals.set(categoryId, (totals.get(categoryId) ?? 0) + amountMinor);
  return [...totals].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

/**
 * Lays out the stacked bars for `buckets` in a `width` by `height` plot (plus 4 for the picked capsule).
 * Sparse labels (every fourth, counted from the current one, at 11) suit 13 weekly bars; Today's blocks
 * label every other one.
 */
export function categoryBarChart({
  buckets,
  pick,
  currency,
  width = 314,
  height = 150,
}: {
  buckets: readonly CategoryBucket[];
  pick: number | null;
  currency: string;
  width?: number;
  height?: number;
}): CategoryBarChart {
  const count = buckets.length;
  const totals = buckets.map((bucket) => bucket.totalMinor);
  const ranked = totals.filter((total) => total > 0).sort((a, b) => b - a);
  const brokenAt = ranked.length >= 2 && ranked[0]! > 3 * ranked[1]! ? totals.indexOf(ranked[0]!) : -1;
  const top = brokenAt >= 0 ? ranked[1]! * 1.5 : (ranked[0] ?? 0);
  const grid = top > 0 ? niceGrid(top) : 10000;
  const scaleTop = Math.max(top, grid) * 1.08;
  const whole = (minor: number) => formatMoney(minor, currency, { whole: true });
  const gridValues = [0, grid];
  const axisWidth = Math.floor(Math.max(...gridValues.map((value) => textWidth(whole(value), 12)))) + 8;
  const plotTop = brokenAt >= 0 ? BREAK_TOP : PLAIN_TOP;
  const base = height - AXIS_ROOM;
  const yOf = (minor: number) => base - (minor * (base - plotTop)) / scaleTop;
  const step = (width - axisWidth) / Math.max(count, 1);
  const barWidth = Math.min(BAR_MAX, step * 0.62);
  const radius = Math.min(RADIUS_MAX, barWidth / 2);
  const order = stackOrder(buckets);
  const sparse = count > 12 && buckets[0]?.unit === 'week';
  const size = sparse ? 11 : 12;
  const every = sparse ? 4 : buckets[0]?.unit === 'hours' ? 2 : 1;
  const anchor = Math.max(0, buckets.findIndex((bucket) => bucket.current));

  const bars = buckets.map((bucket, index): CategoryBar => {
    const slotX = axisWidth + index * step;
    const x = slotX + (step - barWidth) / 2;
    const total = totals[index]!;
    const empty = total <= 0;
    const barTop = empty ? base - STUB : index === brokenAt ? plotTop : Math.min(yOf(total), base - STUB);
    const segments: BarSegment[] = [];
    let broken: CategoryBar['broken'] = null;
    if (!empty) {
      const scale = (base - barTop) / total;
      const shown = foldSlices(bucket.amounts, 6);
      const kept = new Map(shown.flatMap((slice) => (slice.kind === 'category' ? [[slice.categoryId, slice] as const] : [])));
      const stack: CategorySlice[] = order.flatMap((id) => (kept.has(id) ? [kept.get(id)!] : []));
      const other = shown.find((slice) => slice.kind === 'other');
      if (other) stack.push(other);
      let floor = base;
      stack.forEach((slice, at) => {
        const tall = slice.amountMinor * scale;
        const gap = at < stack.length - 1 && tall > 2.5 ? SEGMENT_GAP : 0;
        segments.push({ slice, y: floor - tall, height: Math.max(0.6, tall - gap) });
        floor -= tall;
      });
      if (index === brokenAt)
        broken = {
          slashY: plotTop + 16,
          label: whole(total),
          labelX: Math.min(Math.max(x + barWidth / 2, axisWidth + 26), width - 26),
          labelY: plotTop - 8,
        };
    }
    return { slotX, slotWidth: step, x, width: barWidth, radius, top: barTop, stub: empty, future: bucket.future, segments, broken };
  });

  const pillText = pick === null ? null : buckets[pick]?.pill ?? null;
  let pill: CategoryBarChart['pill'] = null;
  let hide: [number, number] | null = null;
  if (pick !== null && pillText !== null) {
    const pillWidth = textWidth(pillText, 12) + 18;
    const centre = axisWidth + pick * step + step / 2;
    const left = Math.min(Math.max(centre - pillWidth / 2, axisWidth - 4), width - pillWidth);
    pill = { x: left, y: base + 7, width: pillWidth, height: 20, text: pillText };
    hide = [left - 8, left + pillWidth + 8];
  }

  const labels: BarLabel[] = [];
  buckets.forEach((bucket, index) => {
    if (index === pick) return;
    if ((anchor - index) % every !== 0) return;
    const text = sparse ? bucket.short : bucket.axis;
    const centre = axisWidth + index * step + step / 2;
    const half = textWidth(text, size) / 2;
    if (hide && hide[0] < centre + half && centre - half < hide[1]) return;
    labels.push({ x: centre, y: base + 21, text, size, strong: bucket.current && pick === null, future: bucket.future });
  });

  return {
    width,
    height: height + 4,
    axisWidth,
    base,
    gridlines: gridValues.map((value) => ({ y: yOf(value), label: whole(value) })),
    bars,
    labels,
    pill,
  };
}

/** The bar under `x`, or null left of the plot. */
export function barAt(chart: CategoryBarChart, x: number): number | null {
  if (x < chart.axisWidth) return null;
  const index = chart.bars.findIndex((bar) => x >= bar.slotX && x < bar.slotX + bar.slotWidth);
  return index >= 0 ? index : null;
}
