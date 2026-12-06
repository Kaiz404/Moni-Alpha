import { useEffect } from 'react';
import {
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';

/**
 * Seconds that run on the UI thread while `running`, for a looping drawing (a moving background,
 * a shining card). It stops where it is when `running` goes false (the screen lost focus) and holds
 * at 0 under Reduce Motion, so a moving drawing shows its still pose.
 */
export function useMotionClock(running: boolean): SharedValue<number> {
  const reduceMotion = useReducedMotion();
  const seconds = useSharedValue(0);
  const frame = useFrameCallback((info) => {
    seconds.set(seconds.get() + (info.timeSincePreviousFrame ?? 0) / 1000);
  }, false);
  const run = running && !reduceMotion;
  useEffect(() => {
    if (reduceMotion) seconds.set(0);
    frame.setActive(run);
  }, [frame, run, reduceMotion, seconds]);
  return seconds;
}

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

/** CSS ease-in-out, which the canvas boards' keyframes use. */
export function easeInOut(u: number): number {
  'worklet';
  return cubicBezier(0.42, 0, 0.58, 1, u);
}

/** 0 → 1 → 0 over `period` seconds, eased, `delay` seconds ahead: a CSS 0%, 50%, 100% keyframe loop. */
export function pingPong(seconds: number, period: number, delay = 0): number {
  'worklet';
  const p = (((seconds + delay) % period) + period) % period / period;
  return easeInOut(p < 0.5 ? p * 2 : (1 - p) * 2);
}
