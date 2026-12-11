import { useEffect, useState, type ReactNode } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { ListCard } from '@/components/ui/list-card';

export const SKELETON_DELAY_MS = 300;

/** How long loaded content takes to fade in over its skeleton. */
export const HANDOFF_FADE_MS = 250;

type HandoffPhase = 'skeleton' | 'handoff' | 'content';

/**
 * A page's skeleton, then its content. When `fades`, the content fades in over the skeleton, which
 * stays drawn beneath until the fade ends, so a field both draw never blinks through to the page.
 */
export function SkeletonHandoff({
  loading,
  fades,
  skeleton,
  onContentLayout,
  children,
}: {
  loading: boolean;
  /** Content that arrives fades in (M1); under the splash's veil or with reduced motion it is just there. */
  fades: boolean;
  skeleton: ReactNode;
  onContentLayout?: (event: LayoutChangeEvent) => void;
  children: ReactNode;
}) {
  const [phase, setPhase] = useState<HandoffPhase>(loading ? 'skeleton' : 'content');
  if (loading && phase !== 'skeleton') setPhase('skeleton');
  if (!loading && phase === 'skeleton') setPhase(fades ? 'handoff' : 'content');
  useEffect(() => {
    if (phase !== 'handoff') return;
    const timer = setTimeout(() => setPhase('content'), HANDOFF_FADE_MS + 50);
    return () => clearTimeout(timer);
  }, [phase]);
  return (
    <View className="flex-1">
      {phase === 'content' ? null : (
        <View
          className="absolute inset-0"
          pointerEvents={phase === 'handoff' ? 'none' : 'auto'}
        >
          {skeleton}
        </View>
      )}
      {phase === 'skeleton' ? null : (
        <Animated.View
          className="flex-1"
          entering={fades ? FadeIn.duration(HANDOFF_FADE_MS) : undefined}
          onLayout={onContentLayout}
        >
          {children}
        </Animated.View>
      )}
    </View>
  );
}

/** V2F-States row bars vary so the list reads as rows, not a pattern: title, meta, amount. */
const BARS = [
  { title: '60%', meta: '40%', amount: 60 },
  { title: '48%', meta: '32%', amount: 48 },
  { title: '52%', meta: '38%', amount: 56 },
] as const;

export function Skeleton({
  rows = 3,
  label = 'Loading',
}: {
  rows?: number;
  /** What TalkBack reads, such as "Loading older spends". */
  label?: string;
}) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), SKELETON_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!shown) return null;
  return (
    <View
      accessibilityLabel={label}
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
    >
      <ListCard>
        {Array.from({ length: rows }, (_, index) => {
          const bars = BARS[index % BARS.length];
          return (
            <View
              key={index}
              className="h-[66px] flex-row items-center gap-3.5 px-[18px]"
            >
              <View className="h-[42px] w-[42px] rounded-full bg-sand-light" />
              <View className="flex-1 gap-2">
                <View
                  className="h-3.5 rounded-full bg-sand-light"
                  style={{ width: bars.title }}
                />
                <View
                  className="h-2.5 rounded-full bg-sand-light"
                  style={{ width: bars.meta }}
                />
              </View>
              <View
                className="h-3.5 rounded-full bg-sand-light"
                style={{ width: bars.amount }}
              />
            </View>
          );
        })}
      </ListCard>
    </View>
  );
}
