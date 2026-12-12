import { useReducedMotion } from 'react-native-reanimated';

/**
 * A `layout` transition for an Animated view, or none under Reduce Motion (Android's animations
 * off). Every `layout=` goes through this. Reanimated 4.5 holds back the view's new frame for the
 * transition to deliver, and never mounts a transition's last frame. Under Reduce Motion the first
 * frame is the last, so the view kept its old frame and rows drew on top of each other.
 */
export function useLayoutMotion<T>(transition: T): T | undefined {
  return useReducedMotion() ? undefined : transition;
}
