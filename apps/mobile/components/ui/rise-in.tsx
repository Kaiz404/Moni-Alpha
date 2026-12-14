import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import {
  View,
  type ViewProps,
  type ViewStyle,
  type ViewInstance,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { springs, type SpringToken } from '@repo/design';

const RISE = 8;
const FADE = { duration: 200 };
/** V2F-Motion "List first load": the first 6 rows rise, the rest are already in place. */
const MAX_RISING = 6;
/** Rows that mount later than this after their list (new data, a refresh) do not rise. */
const FIRST_LOAD_WINDOW_MS = 600;
/** Past the fade and every spring a list rises on; the row is then drawn at rest. */
const REST_AFTER_MS = 600;

type Entrance = {
  mountedAt: number;
  delay: number;
  stagger: number;
  spring: SpringToken;
};

const EntranceContext = createContext<Entrance | null>(null);

/**
 * Wraps a list whose first rows rise 8 and fade in once, on first load:
 * rows 30 apart on the press spring (V2F-Motion), or the + chooser's 120
 * then 50 apart on control (V2F-Nav).
 */
export function RiseInGroup({
  delay = 0,
  stagger = 30,
  spring = 'press',
  children,
}: {
  delay?: number;
  stagger?: number;
  spring?: SpringToken;
  children: ReactNode;
}) {
  const [mountedAt] = useState(() => Date.now());
  const entrance = useMemo(
    () => ({ mountedAt, delay, stagger, spring }),
    [mountedAt, delay, stagger, spring],
  );
  return (
    <EntranceContext.Provider value={entrance}>
      {children}
    </EntranceContext.Provider>
  );
}

type Arrival = 'rise' | 'fade' | 'none';

const RESTED: ViewStyle = { opacity: 1 };

/**
 * Drops every style Reanimated hands it once `rested`. Reanimated's own copy of a finished style can
 * go missing or stay at its first frame, and a row must be visible either way.
 */
function RowView({
  rested,
  style,
  children,
  ref,
  collapsable,
  nativeID,
}: ViewProps & { rested: boolean; ref?: Ref<ViewInstance> }) {
  return (
    <View
      ref={ref}
      collapsable={collapsable}
      nativeID={nativeID}
      style={rested ? RESTED : style}
    >
      {children}
    </View>
  );
}

const AnimatedRowView = Animated.createAnimatedComponent(RowView);

/**
 * One row of a `RiseInGroup`. On first load the first 6 rise; a row that
 * arrives later (the next page, new data) fades in alone with no rise, as
 * V2F-States draws older spends arriving. Under Reduce Motion rows are
 * there at once. A row whose index changes keeps the entrance it began.
 */
export function RiseIn({
  index,
  children,
}: {
  index: number;
  children: ReactNode;
}) {
  const entrance = useContext(EntranceContext);
  const reduceMotion = useReducedMotion();
  const [{ arrival, delay, spring }] = useState(() =>
    arrive(entrance, index, reduceMotion),
  );
  const [rested, setRested] = useState(false);
  const shown = useSharedValue(arrival === 'none' ? 1 : 0);
  const settled = useSharedValue(arrival === 'rise' ? 0 : 1);

  useEffect(() => {
    if (arrival === 'none') return;
    shown.set(withDelay(delay, withTiming(1, FADE)));
    if (arrival === 'rise') {
      settled.set(withDelay(delay, withSpring(1, springs[spring])));
    }
    const timer = setTimeout(() => {
      shown.set(1);
      settled.set(1);
      setRested(true);
    }, delay + REST_AFTER_MS);
    return () => clearTimeout(timer);
  }, [arrival, delay, spring, settled, shown]);

  const style = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [{ translateY: RISE * (1 - settled.get()) }],
  }));

  if (arrival === 'none') return children;
  return (
    <AnimatedRowView
      rested={rested}
      style={style}
    >
      {children}
    </AnimatedRowView>
  );
}

function arrive(
  entrance: Entrance | null,
  index: number,
  reduceMotion: boolean,
): { arrival: Arrival; delay: number; spring: SpringToken } {
  const spring = entrance?.spring ?? 'press';
  const there = { arrival: 'none', delay: 0, spring } as const;
  if (!entrance || reduceMotion) return there;
  if (Date.now() - entrance.mountedAt >= FIRST_LOAD_WINDOW_MS)
    return { arrival: 'fade', delay: 0, spring };
  if (index >= MAX_RISING) return there;
  return {
    arrival: 'rise',
    delay: entrance.delay + index * entrance.stagger,
    spring,
  };
}
