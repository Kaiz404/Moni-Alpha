import { formatMoney } from '../glossary';
import type { FlowBucket } from '../read-model/flow-series';
import { niceCeil, type ChartBox, type ChartLabel, type ChartTickMark } from './month-charts';

export type FlowBar = { x: number; width: number; top: number };

export type FlowSlot = {
  key: string;
  /** The column a pointer snaps to, from `x` for `width` px. */
  x: number;
  width: number;
  centre: number;
  /** Null for a zero amount; anything above zero stands at least 3 px tall. */
  spent: FlowBar | null;
  moneyIn: FlowBar | null;
  /** The taller bar's top, or the base when both are zero. */
  top: number;
};

export type FlowChart = {
  labels: ChartLabel[];
  rows: number[];
  grid: { left: number; right: number; top: number; base: number };
  slots: FlowSlot[];
  ticks: ChartTickMark[];
};

const SIDE = 6;
const LEAST_TOP = 4000;
const MOST_BAR = 16;
const LEAST_BAR = 2;
const SHORTEST = 3;
const PAIR_GAP = 3;
const LABEL_CHAR = 7;
const LABEL_PADDING = 10;

/**
 * Activity's chart for a picked range: per bucket of `flowSeries`, a Spent bar and a Money in bar side
 * by side on one zero-based axis that rises in four nice steps, and each bucket's label under it,
 * thinned to every second, third… bucket when they would collide.
 */
export function flowChart({ buckets, currency, box }: { buckets: readonly FlowBucket[]; currency: string; box: ChartBox }): FlowChart {
  const left = box.axis + SIDE;
  const right = box.width - SIDE;
  const top = box.top;
  const base = box.height - box.bottom;
  const step = niceCeil(Math.max(LEAST_TOP, ...buckets.flatMap((bucket) => [bucket.spentMinor, bucket.inMinor])) / 4);
  const max = step * 4;
  const yOf = (minor: number) => base - ((base - top) * minor) / max;
  const width = (right - left) / Math.max(buckets.length, 1);
  const bar = Math.max(LEAST_BAR, Math.min(MOST_BAR, (width * 0.7 - PAIR_GAP) / 2));
  const pair = bar * 2 + PAIR_GAP;
  const barOf = (minor: number, x: number): FlowBar | null =>
    minor > 0 ? { x, width: bar, top: Math.min(yOf(minor), base - SHORTEST) } : null;
  const widest = Math.max(0, ...buckets.map((bucket) => bucket.label.length)) * LABEL_CHAR + LABEL_PADDING;
  const every = Math.max(1, Math.ceil(widest / width));
  const rows = [0, 1, 2, 3, 4].map((row) => step * row);
  const slots = buckets.map((bucket, index) => {
    const x = left + index * width;
    const centre = x + width / 2;
    const spent = barOf(bucket.spentMinor, centre - pair / 2);
    const moneyIn = barOf(bucket.inMinor, centre - pair / 2 + bar + PAIR_GAP);
    return { key: bucket.key, x, width, centre, spent, moneyIn, top: Math.min(spent?.top ?? base, moneyIn?.top ?? base) };
  });
  return {
    labels: rows.map((value) => ({ y: yOf(value), text: formatMoney(value, currency, { whole: true }), tone: 'meta' })),
    rows: rows.map(yOf),
    grid: { left, right, top, base },
    slots,
    ticks: buckets.flatMap((bucket, index) => (index % every === 0 ? [{ x: slots[index]!.centre, text: bucket.label, today: false }] : [])),
  };
}
