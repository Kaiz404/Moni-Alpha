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
