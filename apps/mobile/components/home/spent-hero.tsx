import { useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';
import Svg, { Circle, G } from 'react-native-svg';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { TintBubble } from '@/components/ui/transaction-row';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';
import { withAlpha } from '@/lib/theme/glyph-on';
import { formatMoney, currencySymbol } from '@repo/core';
import { springs } from '@repo/design';

import type { CategoryLook } from './category-look';

const BOX = 148;
const STROKE = 11;
const STEP = 15;
const RINGS = 4;
/** A full share would close the round caps over each other. */
const MOST = 0.9999;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// The rings sweep in one after another on the first show of a session.
let sweptThisSession = false;

/** How long a share held while Home was covered waits after Home is back, for the page above to slide away. */
const REFOCUS_MS = 380;

export type HeroPart = CategoryLook & { amountMinor: number };

function RingArc({
  radius,
  from,
  share,
  color,
  delay,
}: {
  radius: number;
  from: number;
  share: number;
  color: string;
  delay: number;
}) {
  const reduceMotion = useReducedMotion();
  const length = 2 * Math.PI * radius;
  // An arc grows from `from` (nothing, the first time) when it mounts and springs between shares
  // after; the first show of a session staggers the rings.
  const [first] = useState(() => !sweptThisSession);
  const shown = useSharedValue(reduceMotion ? share : from);
  useEffect(() => {
    if (reduceMotion) shown.set(share);
    else shown.set(withDelay(first ? delay : 0, withSpring(share, springs.value)));
  }, [share, delay, first, reduceMotion, shown]);
  const props = useAnimatedProps(() => ({
    strokeDashoffset: length * (1 - Math.min(Math.max(shown.get(), 0), MOST)),
    strokeOpacity: shown.get() > 0.001 ? 1 : 0,
  }));
  return (
    <AnimatedCircle
      cx={BOX / 2}
      cy={BOX / 2}
      r={radius}
      fill="none"
      stroke={color}
      strokeWidth={STROKE}
      strokeLinecap="round"
      strokeDasharray={`${length} ${length}`}
      transform={`rotate(-90 ${BOX / 2} ${BOX / 2})`}
      animatedProps={props}
    />
  );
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

function LegendRow({ part, currency, opens }: { part: HeroPart; currency: string; opens?: boolean }) {
  const tokens = useThemeTokens();
  return (
    <>
      <TintBubble
        icon={part.icon}
        color={part.color}
        size={22}
      />
      <View className="min-w-0 flex-1 flex-row items-center gap-0.5">
        <Text
          numberOfLines={2}
          className="min-w-0 shrink font-display-semibold text-[13px] leading-[18px] text-on-field-2"
        >
          {part.name}
        </Text>
        {opens ? (
          <IconSymbol
            name="chevron-right"
            size={16}
            color={tokens.onField2}
          />
        ) : null}
      </View>
      <Text
        className="shrink font-display-bold text-[15px] leading-[20px] text-on-field"
        style={{ fontVariant: ['tabular-nums'], maxWidth: '55%' }}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {formatMoney(part.amountMinor, currency)}
      </Text>
    </>
  );
}

/**
 * Home's hero on the Mint field: concentric rings for the period's top three categories and Other,
 * biggest outermost, each arc its share; then Spent, the amount and the legend high to low. With
 * `onOther`, the legend's Other is a button.
 */
export function SpentHero({
  parts,
  totalMinor,
  currency,
  period,
  onOther,
}: {
  parts: readonly HeroPart[];
  totalMinor: number;
  currency: string;
  period: string;
  onOther?: () => void;
}) {
  const tokens = useThemeTokens();
  useEffect(() => {
    if (parts.length) sweptThisSession = true;
  }, [parts.length]);
  // A frozen screen comes back with each arc's props from its first render, not its animated ones,
  // so an arc that grew from nothing shows nothing. The same happens when a system dialog covers
  // Moni mid-grow on a cold start. Leaving the page or Moni remounts the arcs from what they last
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
  const drawn = useRef<number[]>([]);
  const shares = parts.map((part) => (totalMinor > 0 ? part.amountMinor / totalMinor : 0));
  // A share that changes while another page covers Home (an entry approved from the capture page)
  // waits, and grows once Home is back in front and the page above has slid away.
  const focused = useIsFocused();
  const [seen, setSeen] = useState(shares);
  const sharesKey = shares.join(',');
  const wasFocused = useRef(focused);
  useEffect(() => {
    if (!focused) {
      wasFocused.current = false;
      return;
    }
    const next = sharesKey ? sharesKey.split(',').map(Number) : [];
    if (wasFocused.current) {
      setSeen(next);
      return;
    }
    wasFocused.current = true;
    const timer = setTimeout(() => setSeen(next), REFOCUS_MS);
    return () => clearTimeout(timer);
  }, [focused, sharesKey]);
  useEffect(() => {
    drawn.current = seen;
  });
  const track = withAlpha(tokens.onField, 0.11);
  const said = parts.length
    ? `${formatMoney(totalMinor, currency)} spent ${period}: ${parts.map((part) => `${part.name} ${formatMoney(part.amountMinor, currency)}`).join(', ')}`
    : `Nothing spent ${period}`;
  return (
    <View className="min-h-[196px] flex-row items-center gap-[18px]">
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={said}
      >
        <Svg
          width={BOX}
          height={BOX}
        >
          {Array.from({ length: RINGS }, (_, ring) => {
            const radius = BOX / 2 - STROKE / 2 - 1 - ring * STEP;
            const part = parts[ring];
            return (
              <G key={ring}>
                <Circle
                  cx={BOX / 2}
                  cy={BOX / 2}
                  r={radius}
                  fill="none"
                  stroke={track}
                  strokeWidth={STROKE}
                />
                {part ? (
                  <RingArc
                    key={visit}
                    radius={radius}
                    from={drawn.current[ring] ?? 0}
                    share={seen[ring] ?? 0}
                    color={part.mark}
                    delay={200 + ring * 120}
                  />
                ) : null}
              </G>
            );
          })}
        </Svg>
      </View>
      <View className="min-w-0 flex-1">
        <View
          {...UNSAID}
          className="gap-1"
        >
          <Text className="font-display-semibold text-[14px] leading-[18px] text-on-field-2">Spent</Text>
          <BigAmount
            amountMinor={totalMinor}
            currency={currency}
          />
        </View>
        <View className="mt-3 gap-0.5">
          {parts.map((part) =>
            part.key === 'other' && onOther ? (
              <Press
                key={part.key}
                testID={tid('home', 'hero', 'other')}
                accessibilityRole="button"
                accessibilityLabel={`Other, ${formatMoney(part.amountMinor, currency)}, see every category`}
                hitSlop={{ top: 2, bottom: 16 }}
                className="min-h-7 flex-row items-center gap-2"
                onPress={onOther}
              >
                <LegendRow
                  part={part}
                  currency={currency}
                  opens
                />
              </Press>
            ) : (
              <View
                key={part.key}
                {...UNSAID}
                className="min-h-7 flex-row items-center gap-2"
              >
                <LegendRow
                  part={part}
                  currency={currency}
                />
              </View>
            ),
          )}
        </View>
      </View>
    </View>
  );
}
