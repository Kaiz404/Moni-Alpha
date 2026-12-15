import { useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { blockId, Bone, BoneLine } from '@/components/ui/skeleton';
import { TintBubble } from '@/components/ui/transaction-row';
import { Text } from '@/components/ui/text';
import { useThemeTokens, type ThemeTokens } from '@/hooks/use-theme-tokens';
import { chartStep } from '@/lib/haptics';
import { tid } from '@/lib/test-ids';
import { withAlpha } from '@/lib/theme/glyph-on';
import {
  formatMoney,
  currencySymbol,
  heroRingAt,
  heroRingTracks,
  heroRings,
  HERO_RINGS_MOST,
  totalOf,
  type CategoryAmount,
  type FinanceCategory,
  type HeroRings,
} from '@repo/core';
import { springs } from '@repo/design';

import { categoryLook, type CategoryLook } from './category-look';

const BOX = 148;
/** A full share would close the round caps over each other. */
const MOST = 0.9999;
/** Longer than the biggest ring's circumference, so one dash draws any ring's arc and its gap never wraps. */
const DASH = Math.PI * BOX;
/** The rings the finger is not on, as Spent by category's bars fade. */
const FADE = 0.28;
const FADE_TIMING = { duration: 150 };
/** The ranked list beside the rings stops here; the rest are on the rings and behind the side's tap. */
const LIST_ROWS = 3;
const HERO_FRAME = 'min-h-[196px] flex-row items-center gap-[18px]';
const HERO_BLOCK = blockId('hero');
const LEGEND_FRAME = 'min-h-7 flex-row items-center gap-2';
/**
 * Room for all three ranked rows whatever the period holds, so Spent and the figure sit in one place
 * loading, empty and full, and the side's centring never moves them when the data lands (#273).
 */
const LEGEND_BOX = 'mt-3 min-h-[88px] gap-0.5';
const LEGEND_BLOCK = blockId('hero-legend');
/** The tallest figure's line at 46, grown with the text size as the figure's own line is. */
const AMOUNT_LINE = 42;
const LABEL_TEXT = 'min-w-0 shrink font-display-semibold text-[14px] leading-[18px] text-on-field-2';
const HOLD_MS = 200;
/** A finger this far up or down is scrolling the page. */
const SCROLL_PX = 12;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// The rings sweep in one after another on the first show of a session.
let sweptThisSession = false;

/** How long a change held while Home was covered waits after Home is back, for the page above to slide away. */
const REFOCUS_MS = 380;

export type HeroPart = CategoryLook & { amountMinor: number };

/** The hero for a period: the rings from `@repo/core` (#266), each slice with its look. */
export type Hero = { totalMinor: number; rings: HeroRings; parts: readonly HeroPart[] };

export function spentHero(
  amounts: readonly CategoryAmount[],
  categoriesById: Readonly<Record<string, FinanceCategory>>,
  tokens: ThemeTokens,
): Hero {
  const rings = heroRings(amounts, BOX);
  return {
    totalMinor: totalOf(amounts),
    rings,
    parts: rings.slices.map((slice) => ({
      ...categoryLook(slice, categoriesById, tokens),
      amountMinor: slice.amountMinor,
    })),
  };
}

/** Where a ring slot is drawn: a ring that leaves keeps a slot, so it shrinks away instead of vanishing. */
type RingFrame = { radius: number; stroke: number; share: number; track: number };

function ringFrames({ totalMinor, rings: { radii, stroke }, parts }: Hero): RingFrame[] {
  const innermost = radii[radii.length - 1]!;
  return Array.from({ length: HERO_RINGS_MOST }, (_, ring) => ({
    radius: radii[ring] ?? innermost,
    stroke,
    share: parts[ring] && totalMinor > 0 ? parts[ring].amountMinor / totalMinor : 0,
    track: ring < radii.length ? 1 : 0,
  }));
}

function RingSlot({
  to,
  from,
  color,
  track,
  delay,
  faded,
}: {
  to: RingFrame;
  from: RingFrame;
  color: string | undefined;
  track: string;
  delay: number;
  faded: boolean;
}) {
  const reduceMotion = useReducedMotion();
  // An arc grows from `from` (nothing, the first time) when it mounts and springs between frames
  // after; the first show of a session staggers the rings.
  const [first] = useState(() => !sweptThisSession);
  const radius = useSharedValue(from.radius);
  const stroke = useSharedValue(from.stroke);
  const shown = useSharedValue(reduceMotion ? to.share : from.share);
  const tracked = useSharedValue(from.track);
  const lit = useSharedValue(1);
  const kept = useRef(color);
  if (color) kept.current = color;
  useEffect(() => {
    const move = (value: number) => (reduceMotion ? value : withSpring(value, springs.value));
    radius.set(move(to.radius));
    stroke.set(move(to.stroke));
    tracked.set(move(to.track));
    if (reduceMotion) shown.set(to.share);
    else shown.set(withDelay(first ? delay : 0, withSpring(to.share, springs.value)));
  }, [to.radius, to.stroke, to.share, to.track, delay, first, reduceMotion, radius, stroke, shown, tracked]);
  useEffect(() => {
    lit.set(withTiming(faded ? FADE : 1, FADE_TIMING));
  }, [faded, lit]);
  const trackProps = useAnimatedProps(() => ({
    r: radius.get(),
    strokeWidth: stroke.get(),
    strokeOpacity: Math.min(Math.max(tracked.get(), 0), 1),
  }));
  const arcProps = useAnimatedProps(() => ({
    r: radius.get(),
    strokeWidth: stroke.get(),
    strokeDashoffset: DASH - 2 * Math.PI * radius.get() * Math.min(Math.max(shown.get(), 0), MOST),
    strokeOpacity: shown.get() > 0.001 ? lit.get() : 0,
  }));
  return (
    <>
      <AnimatedCircle
        cx={BOX / 2}
        cy={BOX / 2}
        fill="none"
        stroke={track}
        animatedProps={trackProps}
      />
      {kept.current ? (
        <AnimatedCircle
          cx={BOX / 2}
          cy={BOX / 2}
          fill="none"
          stroke={kept.current}
          strokeLinecap="round"
          strokeDasharray={`${DASH} ${DASH}`}
          transform={`rotate(-90 ${BOX / 2} ${BOX / 2})`}
          animatedProps={arcProps}
        />
      ) : null}
    </>
  );
}

/**
 * The finger on the rings (G3): landing on a ring reads it, a sideways drag or a 200 ms hold then any
 * direction moves between rings with a tick each, and a vertical swipe hands the page its scroll.
 * React hears each ring once, and null when the finger lets go.
 */
function useRingScrub(rings: HeroRings, onRing: (ring: number | null) => void) {
  const reached = useSharedValue(-1);
  const holding = useSharedValue(false);
  const latest = useRef(onRing);
  latest.current = onRing;
  const reach = useCallback((ring: number) => {
    chartStep(false);
    latest.current(ring);
  }, []);
  const lift = useCallback(() => latest.current(null), []);
  return useMemo(() => {
    const move = (x: number, y: number) => {
      'worklet';
      const ring = heroRingAt(rings, Math.hypot(x - BOX / 2, y - BOX / 2));
      if (ring === null || ring === reached.get()) return;
      reached.set(ring);
      scheduleOnRN(reach, ring);
    };
    const end = () => {
      'worklet';
      reached.set(-1);
      scheduleOnRN(lift);
    };
    const drag = Gesture.Pan()
      .withTestId('home.hero.drag')
      .activeOffsetX([-6, 6])
      .failOffsetY([-SCROLL_PX, SCROLL_PX])
      .onBegin((event) => move(event.x, event.y))
      .onStart((event) => move(event.x, event.y))
      .onUpdate((event) => move(event.x, event.y))
      .onFinalize(() => {
        if (!holding.get()) end();
      });
    const hold = Gesture.Pan()
      .withTestId('home.hero.hold')
      .activateAfterLongPress(HOLD_MS)
      .onStart((event) => {
        holding.set(true);
        move(event.x, event.y);
      })
      .onUpdate((event) => move(event.x, event.y))
      .onFinalize(() => {
        if (!holding.get()) return;
        holding.set(false);
        end();
      });
    return Gesture.Race(hold, drag);
  }, [rings, reached, holding, reach, lift]);
}

/** Digit sizes by how long the whole part runs, so "1,000,000,013" stays on one line beside the rings (#234). */
function bigSize(amountMinor: number, whole: string): number {
  if (whole.length > 11) return 22;
  if (whole.length > 9) return 26;
  if (whole.length > 7) return 30;
  return amountMinor >= 100000 ? 38 : 46;
}

/** "RM46.70": the symbol and the cents at 36% of the amount, raised by a tenth of it; no symbol for a blank currency. */
function BigAmount({ amountMinor, currency }: { amountMinor: number; currency: string }) {
  const symbol = currencySymbol(currency);
  const [whole = '', cents] = formatMoney(amountMinor, currency).replace(symbol, '').split('.');
  const big = bigSize(amountMinor, whole);
  const small = Math.round(big * 0.36);
  const raised = Math.round(big * 0.1);
  return (
    <View
      className="flex-row items-start"
      accessible={false}
    >
      {symbol ? (
        <Text
          className="font-display-bold text-on-field"
          style={{ fontSize: small, lineHeight: small, marginTop: raised, marginRight: Math.round(big * 0.05), letterSpacing: -0.01 * small }}
        >
          {symbol}
        </Text>
      ) : null}
      <Text
        className="min-w-0 shrink font-display-bold text-on-field"
        style={{ fontSize: big, lineHeight: Math.round(big * 0.92), letterSpacing: -0.035 * big, fontVariant: ['tabular-nums'] }}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {amountMinor ? whole : '0'}
      </Text>
      {amountMinor && cents ? (
        <Text
          className="font-display-bold text-on-field"
          style={{ fontSize: small, lineHeight: small, marginTop: raised, letterSpacing: -0.01 * small }}
        >
          .{cents}
        </Text>
      ) : null}
    </View>
  );
}

/** The rings' label says all of this, so a screen reader hears it once. */
const UNSAID = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

function LegendRow({ part, currency }: { part: HeroPart; currency: string }) {
  return (
    <View className={LEGEND_FRAME}>
      <TintBubble
        icon={part.icon}
        color={part.color}
        size={22}
      />
      <Text
        numberOfLines={2}
        className="min-w-0 flex-1 font-display-semibold text-[13px] leading-[18px] text-on-field-2"
      >
        {part.name}
      </Text>
      <Text
        className="shrink font-display-bold text-[15px] leading-[20px] text-on-field"
        style={{ fontVariant: ['tabular-nums'], maxWidth: '55%' }}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {formatMoney(part.amountMinor, currency)}
      </Text>
    </View>
  );
}

/**
 * Home's hero on the Mint field (#266): a ring for each category spent on in the period, up to six and
 * thinner as there are more, biggest outermost, each arc its share; from seven, the top five and Other.
 * A finger on a ring shows its category and amount where Spent sits and fades the rest (G2, G3). Beside
 * the rings, Spent, the amount and the top three; with `onOpen`, that whole side opens every category.
 */
export function SpentHero({
  hero,
  currency,
  period,
  onOpen,
}: {
  hero: Hero;
  currency: string;
  period: string;
  onOpen?: () => void;
}) {
  const tokens = useThemeTokens();
  const { fontScale } = useWindowDimensions();
  const { totalMinor, rings, parts } = hero;
  useEffect(() => {
    if (parts.length) sweptThisSession = true;
  }, [parts.length]);
  // A frozen screen comes back with each ring's props from its first render, not its animated ones,
  // so an arc that grew from nothing shows nothing. The same happens when a system dialog covers
  // Moni mid-grow on a cold start. Leaving the page or Moni remounts the rings from what they last
  // drew; one that is new since still grows.
  const [visit, setVisit] = useState(0);
  const redraw = useCallback(() => setVisit((count) => count + 1), []);
  useFocusEffect(useCallback(() => redraw, [redraw]));
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') redraw();
    });
    return () => subscription.remove();
  }, [redraw]);
  const frames = ringFrames(hero);
  const framesKey = JSON.stringify(frames);
  // A change while another page covers Home (an entry approved from the capture page) waits, and
  // morphs once Home is back in front and the page above has slid away.
  const focused = useIsFocused();
  const [seen, setSeen] = useState(frames);
  const drawn = useRef(frames.map((frame) => ({ ...frame, share: 0 })));
  const wasFocused = useRef(focused);
  useEffect(() => {
    if (!focused) {
      wasFocused.current = false;
      return;
    }
    const next = JSON.parse(framesKey) as RingFrame[];
    if (wasFocused.current) {
      setSeen(next);
      return;
    }
    wasFocused.current = true;
    const timer = setTimeout(() => setSeen(next), REFOCUS_MS);
    return () => clearTimeout(timer);
  }, [focused, framesKey]);
  useEffect(() => {
    drawn.current = seen;
  });
  const [picked, setPicked] = useState<number | null>(null);
  const scrub = useRingScrub(rings, setPicked);
  const shown = picked === null ? undefined : parts[picked];
  const track = withAlpha(tokens.onField, 0.11);
  const said = parts.length
    ? `${formatMoney(totalMinor, currency)} spent ${period}: ${parts.map((part) => `${part.name} ${formatMoney(part.amountMinor, currency)}`).join(', ')}`
    : `Nothing spent ${period}`;
  const listed = parts.slice(0, LIST_ROWS).map((part) => (
    <LegendRow
      key={part.key}
      part={part}
      currency={currency}
    />
  ));
  const opens = parts.length > 0 && onOpen !== undefined;
  const side = (
    <View {...UNSAID}>
      <View className="flex-row items-center gap-0.5">
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          className={LABEL_TEXT}
        >
          {shown ? shown.name : 'Spent'}
        </Text>
        {opens ? (
          <IconSymbol
            name="chevron-right"
            size={16}
            color={tokens.onField2}
          />
        ) : null}
      </View>
      <View
        className="mt-1"
        style={{ minHeight: AMOUNT_LINE * fontScale }}
      >
        <BigAmount
          amountMinor={shown ? shown.amountMinor : totalMinor}
          currency={currency}
        />
      </View>
      <View
        nativeID={LEGEND_BLOCK}
        className={LEGEND_BOX}
      >
        {listed}
      </View>
    </View>
  );
  return (
    <View
      nativeID={HERO_BLOCK}
      className={HERO_FRAME}
    >
      <GestureDetector gesture={scrub}>
        <View
          collapsable={false}
          accessible
          accessibilityRole="image"
          accessibilityLabel={said}
        >
          <Svg
            width={BOX}
            height={BOX}
          >
            {seen.map((frame, ring) => (
              <RingSlot
                key={`${ring}-${visit}`}
                to={frame}
                from={drawn.current[ring] ?? frame}
                color={parts[ring]?.mark}
                track={track}
                delay={200 + ring * 120}
                faded={picked !== null && picked !== ring}
              />
            ))}
          </Svg>
        </View>
      </GestureDetector>
      {opens ? (
        <Press
          testID={tid('home', 'hero', 'categories')}
          accessibilityLabel="See every category"
          className="min-w-0 flex-1"
          onPress={onOpen}
        >
          {side}
        </Press>
      ) : (
        <View className="min-w-0 flex-1">{side}</View>
      )}
    </View>
  );
}

/** Legend name widths while the hero loads. */
const BLANK_LEGEND = [72, 60, 84] as const;

/**
 * The hero before the first pull: the empty tracks of `rings` rings, Spent, and blocks where the figure and
 * the legend rows land, on the loaded hero's frames.
 */
export function SpentHeroBlank({ rings }: { rings: number }) {
  const tokens = useThemeTokens();
  const { fontScale } = useWindowDimensions();
  const tracks = heroRingTracks(rings, BOX);
  const track = withAlpha(tokens.onField, 0.11);
  return (
    <View
      nativeID={HERO_BLOCK}
      className={HERO_FRAME}
    >
      <Svg
        width={BOX}
        height={BOX}
      >
        {tracks.radii.map((radius) => (
          <Circle
            key={radius}
            cx={BOX / 2}
            cy={BOX / 2}
            r={radius}
            fill="none"
            stroke={track}
            strokeWidth={tracks.stroke}
          />
        ))}
      </Svg>
      <View className="min-w-0 flex-1">
        <Text className={LABEL_TEXT}>Spent</Text>
        <View
          className="mt-1 justify-center"
          style={{ minHeight: AMOUNT_LINE * fontScale }}
        >
          <Bone
            tone="field"
            className="h-9 w-[132px] rounded-full"
          />
        </View>
        <View
          nativeID={LEGEND_BLOCK}
          className={LEGEND_BOX}
        >
          {BLANK_LEGEND.slice(0, Math.min(rings, LIST_ROWS)).map((width) => (
            <View
              key={width}
              className={LEGEND_FRAME}
            >
              <Bone
                tone="field"
                className="h-[22px] w-[22px] rounded-full"
              />
              <View className="min-w-0 flex-1">
                <BoneLine
                  variant={{ size: 13, line: 18 }}
                  width={width}
                  tone="field"
                />
              </View>
              <BoneLine
                variant={{ size: 15, line: 20 }}
                width={64}
                tone="field"
              />
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
