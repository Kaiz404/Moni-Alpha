import { useCallback, useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { View, type ViewProps, type ViewInstance, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { springs } from '@repo/design';

/** Past the sheet spring and the fade; the card is then drawn at rest, or gone. */
const REST_AFTER_MS = 600;
const FADE = { duration: 200 };

type Phase = 'closed' | 'opening' | 'open' | 'closing';

/**
 * Drops every style Reanimated hands it once `rested`, as `RiseIn`'s rows do: Reanimated's copy of a
 * finished style can stay at its first frame, and a card held at height 0 or opacity 0 is a hole.
 */
function GrowView({
  rested,
  restStyle,
  style,
  children,
  ref,
}: ViewProps & { rested: boolean; restStyle: ViewStyle; ref?: Ref<ViewInstance> }) {
  return (
    <View
      ref={ref}
      style={rested ? restStyle : style}
    >
      {children}
    </View>
  );
}

const AnimatedGrowView = Animated.createAnimatedComponent(GrowView);

/**
 * A card the data brings or takes away while the page is shown (M6, L7): it grows in from nothing and
 * pushes what is under it down, then shrinks away and gives the space back. Shown at mount, it is just
 * there. `gap` is the parent's gap, which the card carries inside itself, so a card that is closed or
 * still at height 0 adds no space (#275).
 */
export function GrowIn({
  shown,
  gap,
  instant = false,
  children,
}: {
  shown: boolean;
  gap: number;
  /** Comes and goes at once, as under Reduce Motion: for a change no one sees, such as under the splash. */
  instant?: boolean;
  children: ReactNode;
}) {
  const still = useReducedMotion() || instant;
  const [phase, setPhase] = useState<Phase>(shown ? 'open' : 'closed');
  const kept = useRef(children);
  if (shown) kept.current = children;
  const measured = useRef(0);
  const height = useSharedValue(0);
  const opacity = useSharedValue(0);

  if (shown && (phase === 'closed' || phase === 'closing')) setPhase(still ? 'open' : 'opening');
  if (!shown && (phase === 'open' || phase === 'opening')) setPhase(still ? 'closed' : 'closing');

  const grow = useCallback(() => {
    height.set(withSpring(measured.current, springs.sheet));
    opacity.set(withTiming(1, FADE));
  }, [height, opacity]);

  useEffect(() => {
    if (phase === 'open' || phase === 'closed') return;
    if (phase === 'closing') {
      height.set(measured.current);
      height.set(withSpring(0, springs.sheet));
      opacity.set(1);
      opacity.set(withTiming(0, FADE));
    } else if (measured.current) {
      grow();
    }
    const timer = setTimeout(() => setPhase(phase === 'opening' ? 'open' : 'closed'), REST_AFTER_MS);
    return () => clearTimeout(timer);
  }, [phase, height, opacity, grow]);

  const style = useAnimatedStyle(() => ({ height: height.get(), opacity: opacity.get() }));

  if (phase === 'closed') return null;
  const restStyle = { marginTop: -gap };
  return (
    <AnimatedGrowView
      rested={phase === 'open'}
      restStyle={restStyle}
      style={[restStyle, { overflow: 'hidden' }, style]}
    >
      <View
        style={{ paddingTop: gap }}
        onLayout={(event) => {
          measured.current = event.nativeEvent.layout.height;
          if (phase === 'opening') grow();
        }}
      >
        {kept.current}
      </View>
    </AnimatedGrowView>
  );
}
