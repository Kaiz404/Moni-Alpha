import { shimmer, typeScale, type TypeVariant } from '@repo/design';
import { LinearGradient } from 'expo-linear-gradient';
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
  type ViewInstance,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  makeMutable,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { withAlpha } from '@/lib/theme/glyph-on';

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
  const [phase, setPhase] = useState<HandoffPhase>(
    loading ? 'skeleton' : 'content',
  );
  if (loading && phase !== 'skeleton') setPhase('skeleton');
  if (!loading && phase === 'skeleton')
    setPhase(fades ? 'handoff' : 'content');
  useEffect(() => {
    if (phase !== 'handoff') return;
    const timer = setTimeout(
      () => setPhase('content'),
      HANDOFF_FADE_MS + 50,
    );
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
          entering={
            fades ? FadeIn.duration(HANDOFF_FADE_MS) : undefined
          }
          onLayout={onContentLayout}
        >
          {children}
        </Animated.View>
      )}
    </View>
  );
}

/** The band is this share of the screen's width, and crosses the whole screen each pass. */
const BAND_SHARE = 0.45;
const SWEEP = Easing.bezier(0.45, 0, 0.55, 1);

const HIDDEN = { opacity: 0 } as const;

const BonesShown = createContext(true);

/**
 * A loading slot: the real layout drawn blank (M6). Its frames show at once and its bones after
 * `SKELETON_DELAY_MS`, so a quick load never flashes grey.
 */
export function Blank({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), SKELETON_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <BonesShown.Provider value={shown}>{children}</BonesShown.Provider>
  );
}

export const BONE_ID = 'skeleton:bone';

/**
 * Names a box a component draws the same loaded and blank. `__tests__/skeletons.test.tsx` pairs the
 * named boxes of each screen's two states and fails when a bone sits outside every named box.
 */
export function blockId(name: string): string {
  return `block:${name}`;
}

/** One sweep that every block on screen reads, running while any block is shown. */
const progress = makeMutable(0);
let sweepers = 0;

function useSweep(on: boolean) {
  useEffect(() => {
    if (!on) return;
    sweepers += 1;
    if (sweepers === 1) {
      progress.set(
        withRepeat(
          withTiming(1, {
            duration: shimmer.durationMs,
            easing: SWEEP,
          }),
          -1,
          false,
        ),
      );
    }
    return () => {
      sweepers -= 1;
      if (sweepers > 0) return;
      cancelAnimation(progress);
      progress.set(0);
    };
  }, [on]);
}

/**
 * One loading block: a Sand shape (`tone="field"` on the Mint field) with the shared shimmer, a soft band
 * that crosses the screen on the UI thread. Each block offsets the one sweep by where it sits, so every
 * block on screen shows the same band; under Reduce motion the block is still.
 */
export function Bone({
  className = '',
  style,
  tone = 'sand',
}: {
  /** Size and shape classes, such as `h-3 w-24 rounded-full`. */
  className?: string;
  style?: StyleProp<ViewStyle>;
  tone?: 'sand' | 'field';
}) {
  const shown = useContext(BonesShown);
  const tokens = useThemeTokens();
  const reduceMotion = useReducedMotion();
  const { width } = useWindowDimensions();
  const ref = useRef<ViewInstance>(null);
  const left = useSharedValue(0);
  useSweep(!reduceMotion);
  const band = width * BAND_SHARE;
  const sweep = useAnimatedStyle(() => ({
    transform: [
      {
        translateX:
          progress.get() * (width + band) - band - left.get(),
      },
    ],
  }));
  const peak =
    tone === 'field'
      ? withAlpha(tokens.onField, 0.12)
      : tokens.shimmer;
  const edge = withAlpha(
    tone === 'field' ? tokens.onField : tokens.shimmer,
    0,
  );
  return (
    <View
      ref={ref}
      nativeID={BONE_ID}
      className={`overflow-hidden ${tone === 'sand' ? 'bg-sand-light' : ''} ${className}`}
      style={[
        tone === 'field'
          ? { backgroundColor: withAlpha(tokens.onField, 0.11) }
          : null,
        style,
        shown ? null : HIDDEN,
      ]}
      onLayout={() =>
        ref.current?.measureInWindow((x) => left.set(x))
      }
    >
      {reduceMotion ? null : (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 0,
              width: band,
            },
            sweep,
          ]}
        >
          <LinearGradient
            colors={[edge, peak, edge]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={{ flex: 1 }}
          />
        </Animated.View>
      )}
    </View>
  );
}

/** A text line's box at its own line height, with a bone where the words go. */
export function BoneLine({
  variant,
  width,
  tone,
}: {
  /** A type scale variant, or the size and line height of a text set by classes. */
  variant: TypeVariant | { size: number; line: number };
  width: number | `${number}%`;
  tone?: 'sand' | 'field';
}) {
  const { fontScale } = useWindowDimensions();
  const { size, line } =
    typeof variant === 'string' ? typeScale[variant] : variant;
  return (
    <View
      className="justify-center"
      style={{ height: line * fontScale }}
    >
      <Bone
        className="rounded-full"
        tone={tone}
        style={{ width, height: Math.round(size * 0.8 * fontScale) }}
      />
    </View>
  );
}
