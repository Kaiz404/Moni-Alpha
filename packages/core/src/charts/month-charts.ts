/**
 * Shapes the web's charts share. Coordinates are px inside a `width` × `height` box whose first `axis` px hold the
 * money labels. Values are minor units.
 */
export type ChartBox = { width: number; height: number; axis: number; top: number; bottom: number };

export type ChartLabel = { y: number; text: string; tone: 'meta' | 'ink' | 'mint' };
export type ChartTickMark = { x: number; text: string; today: boolean };
/** One readable day: where the pointer snaps, and what the tooltip says. */
export type ChartDay = { day: number; x: number; y: number; date: string; value: string };
export type Point = { x: number; y: number };

/** The smallest of 1, 2, 2.5, 5 × 10^k at or above `value`. */
export function niceCeil(value: number): number {
  if (value <= 0) return 0;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * power >= value)!;
  return step * power;
}

/** The day nearest `x`, for a pointer over the plot. */
export function nearestDay<T extends { x: number }>(days: readonly T[], x: number): T | null {
  let best: T | null = null;
  for (const day of days) if (!best || Math.abs(day.x - x) < Math.abs(best.x - x)) best = day;
  return best;
}
