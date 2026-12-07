import type { GlowTarget, GuideScreen } from '@repo/core';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useGuideGlow } from '@/components/onboarding/use-guide';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';
import { withAlpha } from '@/lib/theme/glyph-on';

const RING = 4;
const HALO = 10;

/**
 * Wraps the control the guide points at. While the guide is on it, a Lemon ring sits round it and
 * a soft halo breathes; nothing moves the control itself or takes its touches.
 */
export function GuideGlow({
  screen,
  target,
  radius,
  children,
}: {
  screen: GuideScreen;
  target: GlowTarget;
  /** The wrapped control's corner radius; the ring follows it. */
  radius: number;
  children: ReactNode;
}) {
  const on = useGuideGlow(screen, target);
  return (
    <View>
      {children}
      {on ? (
        <GuideRing
          name={target}
          radius={radius}
        />
      ) : null}
    </View>
  );
}

/** The ring alone, for a control the guide points at inside a sheet, such as the chooser's Say it. */
export function GuideRing({
  name,
  radius,
}: {
  name: string;
  radius: number;
}) {
  const tokens = useThemeTokens();
  const reduceMotion = useReducedMotion();
  const breath = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) return;
    breath.set(
      withRepeat(
        withTiming(1, {
          duration: 1100,
          easing: Easing.inOut(Easing.quad),
        }),
        -1,
        true,
      ),
    );
    return () => cancelAnimation(breath);
  }, [breath, reduceMotion]);
  const halo = useAnimatedStyle(() => ({
    opacity: 0.35 + 0.4 * breath.get(),
  }));
  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeIn.duration(300)}
      pointerEvents="none"
      testID={tid('guide', 'glow', name)}
      className="absolute"
      style={{
        top: -RING - 2,
        right: -RING - 2,
        bottom: -RING - 2,
        left: -RING - 2,
      }}
    >
      <Animated.View
        className="absolute"
        style={[
          {
            top: -HALO,
            right: -HALO,
            bottom: -HALO,
            left: -HALO,
            borderRadius: radius + RING + 2 + HALO,
            borderWidth: HALO,
            borderColor: withAlpha(tokens.lemon, 0.35),
          },
          halo,
        ]}
      />
      <View
        className="flex-1"
        style={{
          borderRadius: radius + RING + 2,
          borderWidth: RING,
          borderColor: tokens.lemon,
        }}
      />
    </Animated.View>
  );
}
