import { formatMoney } from '../glossary';

export type RingOptions = {
  /** Centre line of the stroke. */
  radius: number;
  strokeWidth: number;
  /** Clear space between the round ends of two neighbours, at their closest. */
  gap: number;
  /** The smallest arc keeps this many degrees between its cap centres, so it reads as a capsule. */
  minSweep: number;
  /** Past this count the smallest values share one last arc. */
  maxSegments: number;
};

export type RingSegment = {
  /** The inputs this arc stands for; more than one means the grouped remainder. */
  indexes: number[];
  value: number;
  /** Of the total, 0 to 1. */
  share: number;
  /** Clockwise from 12 o'clock, in degrees, between the cap centres. */
  start: number;
  sweep: number;
};

const TURN = 360;

const degrees = (radians: number) => (radians * 180) / Math.PI;

/** The angle two points on the centre line span when `chord` apart. */
const chordAngle = (chord: number, radius: number) =>
  degrees(2 * Math.asin(Math.min(1, chord / (2 * radius))));

/** Each value gets its share of `room`, never under `floor`; those above the floor pay for it. */
function shareOut(values: readonly number[], room: number, floor: number): number[] {
  const floored = new Set<number>();
  for (;;) {
    const free = values.flatMap((value, index) => (floored.has(index) ? [] : [{ value, index }]));
    const left = room - floored.size * floor;
    const sum = free.reduce((total, item) => total + item.value, 0);
    const under = free.filter((item) => (item.value / sum) * left < floor);
    if (!under.length)
      return values.map((value, index) => (floored.has(index) ? floor : (value / sum) * left));
    for (const item of under) floored.add(item.index);
  }
}

type Ranked = { value: number; index: number };

/** Positive values biggest first, ties in input order. */
function rank(values: readonly number[]): Ranked[] {
  return values
    .map((value, index) => ({ value, index }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value || a.index - b.index);
}

/** The first `limit - 1` keep their own arc and the rest share the last, once there are more than `limit`. */
function groupRanked(ranked: readonly Ranked[], limit: number): { value: number; indexes: number[] }[] {
  const named = ranked.length > limit ? ranked.slice(0, limit - 1) : ranked;
  const rest = ranked.slice(named.length);
  const groups = named.map((item) => ({ value: item.value, indexes: [item.index] }));
  if (rest.length)
    groups.push({
      value: rest.reduce((sum, item) => sum + item.value, 0),
      indexes: rest.map((item) => item.index),
    });
  return groups;
}

/**
 * Lays values round a ring of separate round-capped arcs, biggest first from 12 o'clock.
 *
 * A round cap reaches half a stroke past its arc's end, so what the eye reads as an arc's length
 * is its sweep plus one stroke's worth of angle. That visible length is what follows the share.
 * Neighbours sit a fixed chord apart, which keeps the gaps equal whatever their sizes, and one
 * value leaves the same gap between its own two ends.
 */
export function ringSegments(values: readonly number[], options: RingOptions): RingSegment[] {
  const { radius, strokeWidth, gap, minSweep, maxSegments } = options;
  const pitch = chordAngle(strokeWidth + gap, radius);
  const cap = chordAngle(strokeWidth, radius);
  const limit = Math.min(maxSegments, Math.max(1, Math.floor(TURN / (pitch + minSweep))));

  const ranked = rank(values);
  if (!ranked.length) return [];

  const total = ranked.reduce((sum, item) => sum + item.value, 0);
  const groups = groupRanked(ranked, limit);

  const visible = shareOut(
    groups.map((group) => group.value),
    TURN - groups.length * (pitch - cap),
    minSweep + cap,
  );
  let start = pitch / 2;
  return groups.map((group, index) => {
    const sweep = visible[index]! - cap;
    const segment = { ...group, share: group.value / total, start, sweep };
    start += sweep + pitch;
    return segment;
  });
}

export type BudgetRingOptions = {
  /** Centre line of the stroke. */
  radius: number;
  /** Clear space between two neighbours' square ends, along the centre line. */
  gap: number;
  /** The smallest arc keeps this many degrees, so it still shows. */
  minSweep: number;
  /** Past this count the smallest values share one last arc. */
  maxSegments: number;
};

/**
 * Lays values round the month ring (Budget tab, Edit budgets): square-ended arcs biggest first
 * from 12 o'clock, each taking its part of `whole` of the turn, so the turn left over shows the
 * track. Values that add up past `whole` fill the ring between them. `share` is of the values' sum.
 */
export function budgetRingSegments(
  values: readonly number[],
  whole: number | null,
  { radius, gap, minSweep, maxSegments }: BudgetRingOptions,
): RingSegment[] {
  const ranked = rank(values);
  if (!ranked.length) return [];
  const total = ranked.reduce((sum, item) => sum + item.value, 0);
  const groups = groupRanked(ranked, maxSegments);
  const gapAngle = degrees(gap / radius);
  const filled = TURN * Math.min(1, total / Math.max(whole ?? total, total));
  const room = Math.max(filled - groups.length * gapAngle, groups.length * minSweep);
  const visible = shareOut(
    groups.map((group) => group.value),
    room,
    minSweep,
  );
  let start = gapAngle / 2;
  return groups.map((group, index) => {
    const sweep = visible[index]!;
    const segment = { ...group, share: group.value / total, start, sweep };
    start += sweep + gapAngle;
    return segment;
  });
}

export type RingHit = { kind: 'segment'; index: number } | { kind: 'centre' };

/**
 * What a tap at (x, y) from the ring's centre lands on. The whole band belongs to the arcs, a tap
 * in a gap going to the nearer neighbour, so there is no dead spot between them. Null is outside.
 */
export function ringHit(
  segments: readonly Pick<RingSegment, 'start' | 'sweep'>[],
  x: number,
  y: number,
  { radius, strokeWidth, slop }: { radius: number; strokeWidth: number; slop: number },
): RingHit | null {
  const distance = Math.hypot(x, y);
  if (distance < radius - strokeWidth / 2 - slop) return { kind: 'centre' };
  if (distance > radius + strokeWidth / 2 + slop || !segments.length) return null;
  const angle = (degrees(Math.atan2(x, -y)) + TURN) % TURN;
  const away = (segment: Pick<RingSegment, 'start' | 'sweep'>) => {
    const along = (angle - segment.start + TURN) % TURN;
    return along <= segment.sweep ? 0 : Math.min(along - segment.sweep, TURN - along);
  };
  let nearest = 0;
  segments.forEach((segment, index) => {
    if (away(segment) < away(segments[nearest]!)) nearest = index;
  });
  return { kind: 'segment', index: nearest };
}

export type SpentCentre = {
  /** The month's spending; nothing spent reads in whole ringgit. */
  total: string;
  whole: boolean;
  /** "RM116 over" past the budget, "of RM1,800" under it, "spent" with none. */
  line: string;
  over: boolean;
};

/** What the Budget ring's middle reads at rest, the same on the phone and the web. */
export function spentCentre(totalMinor: number, budgetMinor: number | null, currency: string): SpentCentre {
  const whole = totalMinor === 0;
  const total = formatMoney(totalMinor, currency, { whole });
  if (budgetMinor === null) return { total, whole, line: 'spent', over: false };
  const overMinor = totalMinor - budgetMinor;
  return overMinor > 0
    ? { total, whole, line: `${formatMoney(overMinor, currency, { whole: true })} over`, over: true }
    : { total, whole, line: `of ${formatMoney(budgetMinor, currency, { whole: true })}`, over: false };
}
