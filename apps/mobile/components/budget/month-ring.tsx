import { noCategoryIcon, type MinorAmount } from '@repo/types';
import { withAlpha } from '@/lib/theme/glyph-on';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { View } from 'react-native';
import {
  Gesture,
  GestureDetector,
} from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { CategoryIcon } from '@/components/categories/category-icon';
import { SplitAmount } from '@/components/budget/split-amount';
import { arcPath, ringPoint } from '@/components/budget/ring-geometry';
import type { IconSymbolName } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import {
  budgetRingSegments,
  formatMoney,
  ringHit,
  spentCentre,
  type BudgetRingOptions,
  type SpendSlice,
} from '@repo/core';
import { scrubStep } from '@/lib/haptics';
import { springs } from '@repo/design';
import { tid, type TestId } from '@/lib/test-ids';
import { resolveTransactionIcon } from '@/lib/transactions/icon';

/** Budget's month ring (`SX8-01`, `SX8-05`): stroke 16, a 26 category bubble on each arc that holds one. */
const STROKE = 16;
const BUBBLE = 26;
/** The bubble's ring in the ground's colour, so it reads apart from the arc under it. */
const HALO = 3;
const GAP = 3;
const MIN_SWEEP = 1.5;
const MAX_SEGMENTS = 8;
/** An arc shows its bubble once it is this much longer than the bubble. */
const BUBBLE_ROOM = 10;
const TAP_SLOP = 8;
const SELECTED_GROW = 4;
const DIMMED = 0.6;
const FADE_MS = 180;
const NUMBER_FADE_MS = 140;
const AMOUNT = 34;

// The tab can leave and come back; the ring sweeps in only the first time.
let sweptThisSession = false;

/** The centre line sits so the bubbles fit inside the box. */
const radiusOf = (size: number) => size / 2 - STROKE / 2 - (BUBBLE - STROKE) / 2 - 1;

type RingArc = {
  key: string;
  name: string;
  /** Null draws the neutral arc: spending with no category, or the grouped remainder. */
  color: string | null;
  icon: IconSymbolName;
  amountMinor: number;
  share: number;
  start: number;
  sweep: number;
  /** The category names behind a grouped arc; empty for one category. */
  members: string[];
  /** Left the ring this month; it shrinks away and takes no touches. */
  gone: boolean;
};

/** One category's part of the ring: what it spent on the Budget tab, its budget on Edit budgets. */
export type RingSlice = Pick<SpendSlice, 'categoryId' | 'name' | 'icon' | 'color'> & {
  amountMinor: MinorAmount;
};

function ringArcs(slices: readonly RingSlice[], wholeMinor: number | null, options: BudgetRingOptions): RingArc[] {
  return budgetRingSegments(
    slices.map((slice) => Number(slice.amountMinor)),
    wholeMinor,
    options,
  ).map((segment) => {
    const place = { share: segment.share, start: segment.start, sweep: segment.sweep, gone: false };
    if (segment.indexes.length > 1)
      return {
        ...place,
        key: 'other',
        name: 'Other',
        color: null,
        icon: 'dots-horizontal',
        amountMinor: segment.value,
        members: segment.indexes.map((index) => slices[index].name),
      };
    const slice = slices[segment.indexes[0]];
    return {
      ...place,
      key: slice.categoryId ?? 'none',
      name: slice.name,
      color: slice.color,
      icon: slice.categoryId
        ? resolveTransactionIcon(slice.icon, 'expense')
        : noCategoryIcon,
      amountMinor: segment.value,
      members: [],
    };
  });
}

type Drawn = {
  source: RingArc[];
  /** The live arcs, then those leaving. */
  arcs: RingArc[];
  /** Arcs spring to their new places; otherwise they jump and the ring fades in. */
  morph: boolean;
  fade: boolean;
};

/**
 * Arcs that swap places would slide through each other, so a month that reorders the ring fades
 * instead, as Reduce Motion always does.
 */
function nextDrawn(drawn: Drawn, arcs: RingArc[], reduceMotion: boolean): Drawn {
  const live = drawn.arcs.filter((arc) => !arc.gone);
  const has = (list: RingArc[], key: string) => list.some((arc) => arc.key === key);
  const before = live.filter((arc) => has(arcs, arc.key));
  const after = arcs.filter((arc) => has(live, arc.key));
  const morph =
    !reduceMotion && before.every((arc, index) => arc.key === after[index].key);
  const leaving = live
    .filter((arc) => !has(arcs, arc.key))
    .map((arc) => ({ ...arc, gone: true }));
  return {
    source: arcs,
    arcs: morph ? [...arcs, ...leaving] : arcs,
    morph,
    fade: !morph,
  };
}

type ArcProps = {
  arc: RingArc;
  centre: number;
  radius: number;
  morph: boolean;
  fan: boolean;
  selected: boolean;
  dimmed: boolean;
};

function useArcMotion({ arc, morph, fan, dimmed }: ArcProps) {
  const start = useSharedValue(morph && fan ? 0 : arc.start);
  const sweep = useSharedValue(morph ? 0 : arc.sweep);
  const presence = useSharedValue(morph ? 0 : 1);

  useEffect(() => {
    const to = (value: number) =>
      morph ? withSpring(value, springs.value) : value;
    start.set(to(arc.start));
    sweep.set(to(arc.gone ? 0 : arc.sweep));
  }, [arc.start, arc.sweep, arc.gone, morph, start, sweep]);

  useEffect(() => {
    presence.set(
      withSpring(arc.gone ? 0 : dimmed ? DIMMED : 1, springs.press),
    );
  }, [arc.gone, dimmed, presence]);

  return { start, sweep, presence };
}

const AnimatedPath = Animated.createAnimatedComponent(Path);

function ArcStroke(props: ArcProps & { fill: string }) {
  const { fill, selected, centre, radius } = props;
  const { start, sweep, presence } = useArcMotion(props);
  const width = useSharedValue<number>(STROKE);

  useEffect(() => {
    width.set(withSpring(selected ? STROKE + SELECTED_GROW : STROKE, springs.press));
  }, [selected, width]);

  const animatedProps = useAnimatedProps(() => ({
    d: arcPath(centre, radius, start.get(), Math.max(0.01, sweep.get())),
    strokeWidth: width.get(),
    opacity: presence.get(),
  }));

  return (
    <AnimatedPath
      fill="none"
      stroke={fill}
      strokeLinecap="butt"
      animatedProps={animatedProps}
    />
  );
}

function ArcBubble(
  props: ArcProps & {
    fill: string;
    halo: string;
    onActivate: () => void;
    amount: string;
    shareWords: string;
  },
) {
  const { arc, fill, halo, radius, centre, selected, onActivate, amount, shareWords } = props;
  const { start, sweep, presence } = useArcMotion(props);
  const fits = (arc.sweep * Math.PI * radius) / 180 > BUBBLE + BUBBLE_ROOM;
  const box = BUBBLE + HALO * 2;

  const style = useAnimatedStyle(() => {
    const at = ringPoint(centre, radius, start.get() + sweep.get() / 2);
    return {
      opacity: presence.get(),
      transform: [
        { translateX: at.x - box / 2 },
        { translateY: at.y - box / 2 },
      ],
    };
  });

  const within = arc.members.length ? `, ${arc.members.join(', ')}` : '';
  return (
    <Animated.View
      testID={arc.gone ? undefined : tid('budget', 'slice', arc.name)}
      collapsable={false}
      accessible={!arc.gone}
      accessibilityElementsHidden={arc.gone}
      importantForAccessibility={arc.gone ? 'no-hide-descendants' : 'yes'}
      accessibilityRole="button"
      accessibilityLabel={`${arc.name}${within}, ${amount}, ${shareWords}`}
      accessibilityState={{ selected }}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={onActivate}
      className="absolute left-0 top-0 items-center justify-center rounded-full"
      style={[
        { width: box, height: box },
        fits ? { backgroundColor: fill, borderWidth: HALO, borderColor: halo } : null,
        style,
      ]}
    >
      {fits ? (
        <CategoryIcon
          icon={arc.icon}
          on={fill}
          size={15}
        />
      ) : null}
    </Animated.View>
  );
}

/** "31% of spending", without a tiny share rounding to none or a big one to all of it. */
export function shareOf(share: number, whole: string): string {
  if (share > 0 && share < 0.01) return `Under 1% of ${whole}`;
  if (share < 1 && share > 0.99) return `Over 99% of ${whole}`;
  return `${Math.round(share * 100)}% of ${whole}`;
}

type RingBlurScope = {
  /** The ring's own touch, so the page's touch that follows it keeps the pick. */
  touchedRing: () => void;
  /** Adds a ring's way to drop its pick; returns its removal. */
  watch: (clear: () => void) => () => void;
};

/** The page round a ring, which drops the ring's pick when the user turns to anything else. */
export const RingBlur = createContext<RingBlurScope | null>(null);

/**
 * A picked arc lasts only while the ring has the user's attention. Spread `pageProps` on the page's
 * scroll view and provide `scope` round it: a touch anywhere else on the page, a scroll, or `blur`
 * (the screen losing focus) puts every ring inside back to its total.
 */
export function useRingBlur() {
  const clears = useRef(new Set<() => void>());
  const onRing = useRef(false);
  const blur = useCallback(() => {
    for (const clear of clears.current) clear();
  }, []);
  const scope = useMemo<RingBlurScope>(
    () => ({
      touchedRing: () => {
        onRing.current = true;
      },
      watch: (clear) => {
        clears.current.add(clear);
        return () => {
          clears.current.delete(clear);
        };
      },
    }),
    [],
  );
  const pageProps = useMemo(
    () => ({
      onTouchStart: () => {
        if (onRing.current) onRing.current = false;
        else blur();
      },
      onScrollBeginDrag: blur,
    }),
    [blur],
  );
  return { scope, pageProps, blur };
}

/** The ring's ground: the Mint field on the Budget tab, a Paper card on Edit budgets. */
export type RingTone = 'field' | 'card';

/** Text classes for what the middle says, on either ground. */
export const ringText: Record<RingTone, { main: string; quiet: string }> = {
  field: { main: 'text-on-field', quiet: 'text-on-field-2' },
  card: { main: 'text-foreground', quiet: 'text-muted' },
};

type MonthRingProps = {
  /** Parts are `<testID>.tap`, `.selected` and the caller's own in the middle. */
  testID: TestId;
  slices: readonly RingSlice[];
  /** What the arcs are parts of: the month's budget. Null, or less than the slices, fills the ring. */
  wholeMinor: number | null;
  currency: string;
  /** A picked arc lasts until this changes. */
  month: string;
  /** What the slices add up to, for "31% of spending". */
  of: string;
  /** Budgets read in whole ringgit; spending keeps its cents. */
  wholeAmounts?: boolean;
  size: number;
  tone: RingTone;
  /** What the middle shows while no arc is picked. */
  centre: ReactNode;
};

/**
 * The month's categories as square-ended arcs from 12 o'clock, biggest first, each its part of the
 * month's budget, the rest left to the track: spending on the Budget tab and the budgets on Edit
 * budgets. Tap an arc to read it in the middle; tap it again, or the middle, to go back. Inside a
 * `RingBlur`, turning to anything else goes back too.
 */
export function MonthRing({
  testID,
  slices,
  wholeMinor,
  currency,
  month,
  of,
  wholeAmounts = false,
  size,
  tone,
  centre: middle,
}: MonthRingProps) {
  const money = (minor: number) => formatMoney(minor, currency, { whole: wholeAmounts });
  const tokens = useThemeTokens();
  const reduceMotion = useReducedMotion();
  const centre = size / 2;
  const radius = radiusOf(size);
  const arcs = useMemo(
    () => ringArcs(slices, wholeMinor, { radius, gap: GAP, minSweep: MIN_SWEEP, maxSegments: MAX_SEGMENTS }),
    [slices, wholeMinor, radius],
  );
  const [drawn, setDrawn] = useState<Drawn>(() => {
    const entering = !sweptThisSession;
    return {
      source: arcs,
      arcs,
      morph: entering && !reduceMotion,
      fade: entering && reduceMotion,
    };
  });
  if (drawn.source !== arcs) setDrawn(nextDrawn(drawn, arcs, reduceMotion));

  const fan = !sweptThisSession;
  useEffect(() => {
    if (arcs.length) sweptThisSession = true;
  }, [arcs.length]);

  const opacity = useSharedValue(drawn.fade ? 0 : 1);
  useEffect(() => {
    if (!drawn.fade) return;
    opacity.set(0);
    opacity.set(
      withTiming(1, { duration: FADE_MS, reduceMotion: ReduceMotion.Never }),
    );
  }, [drawn, opacity]);
  const ringStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  const [picked, setPicked] = useState<{ month: string; key: string } | null>(
    null,
  );
  const blurScope = useContext(RingBlur);
  useEffect(() => blurScope?.watch(() => setPicked(null)), [blurScope]);
  const selected =
    picked?.month === month
      ? (arcs.find((arc) => arc.key === picked.key) ?? null)
      : null;

  const toggle = (key: string) => {
    scrubStep();
    setPicked(selected?.key === key ? null : { month, key });
  };
  const backToTotal = () => {
    if (!selected) return;
    scrubStep();
    setPicked(null);
  };

  const tap = Gesture.Tap()
    .withTestId(tid(testID, 'tap'))
    .runOnJS(true)
    .onEnd((event, success) => {
      if (!success) return;
      const hit = ringHit(arcs, event.x - centre, event.y - centre, {
        radius,
        strokeWidth: BUBBLE,
        slop: TAP_SLOP,
      });
      if (hit?.kind === 'centre') backToTotal();
      else if (hit) toggle(arcs[hit.index].key);
    });

  const onField = tone === 'field';
  const track = onField ? withAlpha(tokens.onField, 0.11) : tokens.track;
  const halo = onField ? tokens.fieldBottom : tokens.card;
  const text = ringText[tone];
  const inner = 2 * (radius - BUBBLE / 2) - 8;

  return (
    <View
      testID={testID}
      onTouchStart={blurScope?.touchedRing}
      className="items-center justify-center"
      style={{ height: size }}
    >
      <GestureDetector gesture={tap}>
        <View
          collapsable={false}
          style={{ width: size, height: size }}
        >
          <Animated.View
            className="absolute inset-0"
            style={ringStyle}
          >
            <Svg
              width={size}
              height={size}
              viewBox={`0 0 ${size} ${size}`}
              style={{ position: 'absolute' }}
            >
              <Circle
                cx={centre}
                cy={centre}
                r={radius}
                fill="none"
                stroke={track}
                strokeWidth={STROKE}
              />
              {drawn.arcs.map((arc) => (
                <ArcStroke
                  key={arc.key}
                  arc={arc}
                  centre={centre}
                  radius={radius}
                  fill={arc.color ?? tokens.categoryOther}
                  morph={drawn.morph}
                  fan={fan}
                  selected={selected?.key === arc.key}
                  dimmed={selected !== null && selected.key !== arc.key}
                />
              ))}
            </Svg>
            {drawn.arcs.map((arc) => (
              <ArcBubble
                key={arc.key}
                arc={arc}
                centre={centre}
                radius={radius}
                fill={arc.color ?? tokens.categoryOther}
                halo={halo}
                morph={drawn.morph}
                fan={fan}
                selected={selected?.key === arc.key}
                dimmed={selected !== null && selected.key !== arc.key}
                amount={money(arc.amountMinor)}
                shareWords={shareOf(arc.share, of)}
                onActivate={() => toggle(arc.key)}
              />
            ))}
          </Animated.View>
          <View
            pointerEvents="box-none"
            className="absolute inset-0 items-center justify-center"
          >
            {selected ? (
              <Animated.View
                key={`${month}:${selected.key}`}
                testID={tid(testID, 'selected')}
                collapsable={false}
                entering={FadeIn.duration(NUMBER_FADE_MS)}
                accessible
                accessibilityRole="button"
                accessibilityLabel={`${selected.name}, ${money(selected.amountMinor)}, ${shareOf(selected.share, of)}`}
                accessibilityHint="Shows the total"
                accessibilityActions={[{ name: 'activate' }]}
                onAccessibilityAction={backToTotal}
                className="items-center"
                style={{ maxWidth: inner }}
              >
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.2}
                  className={`text-[13px] leading-[18px] font-display-semibold ${text.quiet}`}
                >
                  {selected.name}
                </Text>
                <SplitAmount
                  text={money(selected.amountMinor)}
                  size={AMOUNT}
                  className={text.main}
                />
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.2}
                  className={`mt-0.5 text-[14px] leading-[18px] font-display-semibold ${text.quiet}`}
                >
                  {selected.members.length
                    ? `${selected.members.length} categories, ${Math.max(1, Math.round(selected.share * 100))}%`
                    : shareOf(selected.share, of)}
                </Text>
              </Animated.View>
            ) : (
              <Animated.View
                key={month}
                collapsable={false}
                entering={FadeIn.duration(NUMBER_FADE_MS)}
                className="items-center"
                style={{ maxWidth: inner }}
              >
                {middle}
              </Animated.View>
            )}
          </View>
        </View>
      </GestureDetector>
    </View>
  );
}

/** The Budget tab's middle (`SX8-01`): "Spent in October", the split amount, then "of RM1,800" or how far over. */
export function SpentCentre({
  totalMinor,
  budgetMinor,
  currency,
  monthName,
}: {
  /** The month's spending, the same total the rest of the tab shows. */
  totalMinor: MinorAmount;
  budgetMinor: MinorAmount | null;
  currency: string;
  monthName: string;
}) {
  const words = spentCentre(Number(totalMinor), budgetMinor === null ? null : Number(budgetMinor), currency);
  const text = ringText.field;
  return (
    <View
      accessible
      accessibilityLabel={`Spent in ${monthName}, ${words.total}${words.line === 'spent' ? '' : `${words.over ? ',' : ''} ${words.line}`}`}
      className="items-center"
    >
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}
        className={`text-[13px] leading-[18px] font-display-semibold ${text.quiet}`}
      >
        {`Spent in ${monthName}`}
      </Text>
      <SplitAmount
        testID={tid('budget', 'spend-ring', 'total')}
        text={words.total}
        size={AMOUNT}
        className={text.main}
      />
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}
        className={`mt-0.5 text-[14px] leading-[18px] ${words.over ? `font-display-bold ${text.main}` : `font-display-semibold ${text.quiet}`}`}
      >
        {words.line}
      </Text>
    </View>
  );
}
