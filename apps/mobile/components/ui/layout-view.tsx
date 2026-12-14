import type { ComponentProps } from 'react';
import Animated, { useReducedMotion } from 'react-native-reanimated';

/**
 * An Animated view whose `layout` transition is dropped under Reduce Motion (Android's animations off).
 * Every `layout=` goes through this. Reanimated 4.5 holds back the view's new frame for the transition
 * to deliver, and never mounts a transition's last frame. Under Reduce Motion the first frame is the
 * last, so the view kept its old frame and rows drew on top of each other (#240).
 */
export function LayoutView({ layout, ...props }: ComponentProps<typeof Animated.View>) {
  return <Animated.View {...props} layout={useReducedMotion() ? undefined : layout} />;
}
