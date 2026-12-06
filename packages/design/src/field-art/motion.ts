/** A CSS timing function: a keyword, or cubic-bezier(x1, y1, x2, y2). */
export type FieldEase = 'linear' | 'ease-in-out' | readonly [number, number, number, number];

/**
 * How one moving mark runs, the way a CSS animation does, so the phone's clock and the web's
 * keyframes read the same numbers.
 *
 * - `loop`: progress runs 0 to 1 every `period` seconds, then starts again. With `active` under 1 it
 *   gets to 1 in that share of the period and rests there (keyframes 0%, active%, 100%).
 * - `pingPong`: progress runs 0 to 1 and back every `period` seconds (keyframes 0%, 50%, 100%), each
 *   half eased.
 *
 * `delay` starts it that many seconds in (a negative CSS animation-delay). `rest` is the progress a
 * still drawing shows: under Reduce Motion, on a paused screen, and in a tile.
 */
export type MotionSpec = {
  kind: 'loop' | 'pingPong';
  period: number;
  delay: number;
  ease: FieldEase;
  active?: number;
  rest: number;
};

// Worklets capture what they call when they are defined, so each helper comes before its callers.
/** A CSS cubic-bezier(x1, y1, x2, y2) at progress `x`, solved by bisection. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number, x: number): number {
  'worklet';
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  let lo = 0;
  let hi = 1;
  let t = x;
  for (let i = 0; i < 20; i++) {
    t = (lo + hi) / 2;
    if (at(x1, x2, t) < x) lo = t;
    else hi = t;
  }
  return at(y1, y2, t);
}

export function applyEase(ease: FieldEase, x: number): number {
  'worklet';
  if (ease === 'linear') return x;
  if (ease === 'ease-in-out') return cubicBezier(0.42, 0, 0.58, 1, x);
  return cubicBezier(ease[0], ease[1], ease[2], ease[3], x);
}

/** Where `motion` is after `seconds` of running, 0 to 1. */
export function motionProgress(seconds: number, motion: MotionSpec): number {
  'worklet';
  const { period } = motion;
  const p = ((((seconds + motion.delay) % period) + period) % period) / period;
  if (motion.kind === 'pingPong') return applyEase(motion.ease, p < 0.5 ? p * 2 : (1 - p) * 2);
  const active = motion.active ?? 1;
  return p < active ? applyEase(motion.ease, p / active) : 1;
}

/** `motion` as CSS custom properties: `--t` the duration, `--d` the delay, `--e` the timing function. */
export function motionCss(motion: MotionSpec): Record<'--t' | '--d' | '--e', string> {
  const { ease } = motion;
  return {
    '--t': `${motion.period}s`,
    '--d': `${-motion.delay}s`,
    '--e': typeof ease === 'string' ? ease : `cubic-bezier(${ease.join(', ')})`,
  };
}

/** A pingPong eased in and out, as the boards' 0%, 50%, 100% keyframes run. */
export const pingPong = (period: number, delay = 0, rest = 0): MotionSpec => ({ kind: 'pingPong', period, delay, ease: 'ease-in-out', rest });
