import {
  amountsBetween,
  BARS_PERIODS,
  categoryBarChart,
  categoryBuckets,
  foldSlices,
  formatMoney,
  periodDays,
  periodHead,
  shareLabel,
  totalOf,
  type BarsPeriod,
  type CategoryAmount,
  type CategoryBar,
  type CategoryLedger,
  type FinanceCategory,
} from '@repo/core';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { useUniwind } from 'uniwind';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { TintBubble } from '@/components/ui/transaction-row';
import { useThemeTokens, type ThemeTokens } from '@/hooks/use-theme-tokens';
import { scrubStep } from '@/lib/haptics';
import { tid } from '@/lib/test-ids';
import { withAlpha } from '@/lib/theme/glyph-on';
import { fontFaces } from '@repo/design';

import { categoryLook } from './category-look';
import { PeriodMenu } from './period-menu';

const FADE = 0.28;
const FONT = fontFaces.display.expo;
const FONT_BOLD = fontFaces['display-bold'].expo;

/** A bar's outline: square at the base, its top corners rounded. */
function barOutline(bar: CategoryBar, base: number) {
  const r = Math.min(bar.radius, (base - bar.top) / 2);
  const { x, top, width } = bar;
  return `M${x},${base} L${x},${top + r} Q${x},${top} ${x + r},${top} L${x + width - r},${top} Q${x + width},${top} ${x + width},${top + r} L${x + width},${base} Z`;
}

function Bars({
  ledger,
  period,
  pick,
  onPick,
  categoriesById,
  currency,
  width,
}: {
  ledger: CategoryLedger;
  period: BarsPeriod;
  pick: number | null;
  onPick: (index: number) => void;
  categoriesById: Readonly<Record<string, FinanceCategory>>;
  currency: string;
  width: number;
}) {
  const tokens = useThemeTokens();
  const dark = useUniwind().theme === 'dark';
  const buckets = useMemo(() => categoryBuckets(ledger, period), [ledger, period]);
  const chart = useMemo(() => categoryBarChart({ buckets, pick, currency, width }), [buckets, pick, currency, width]);
  const neutral = withAlpha(tokens.foreground, 0.16);
  return (
    <View style={{ width: chart.width, height: chart.height }}>
      <Svg
        width={chart.width}
        height={chart.height}
      >
        {chart.gridlines.map((line) => (
          <G key={line.label}>
            <Line
              x1={chart.axisWidth}
              x2={chart.width}
              y1={line.y}
              y2={line.y}
              stroke={tokens.hairline}
              strokeWidth={1}
            />
            <SvgText
              x={0}
              y={line.y + 4}
              fontSize={12}
              fontFamily={FONT}
              fill={tokens.muted}
            >
              {line.label}
            </SvgText>
          </G>
        ))}
        <Defs>
          {chart.bars.map((bar, index) =>
            bar.stub ? null : (
              <ClipPath
                key={index}
                id={`bar-${index}`}
              >
                <Path d={barOutline(bar, chart.base)} />
              </ClipPath>
            ),
          )}
        </Defs>
        {chart.bars.map((bar, index) => {
          if (bar.stub)
            return (
              <Rect
                key={index}
                x={bar.x}
                y={chart.base - 4}
                width={bar.width}
                height={4}
                rx={2}
                fill={tokens.sandLight}
                opacity={bar.future ? 0.6 : 1}
              />
            );
          const faded = pick !== null && index !== pick;
          return (
            <G key={index}>
              <G
                clipPath={`url(#bar-${index})`}
                opacity={faded && !dark ? FADE : 1}
              >
                {faded && dark ? (
                  <Rect
                    x={bar.x}
                    y={bar.top}
                    width={bar.width}
                    height={chart.base - bar.top}
                    fill={neutral}
                  />
                ) : (
                  bar.segments.map((segment, at) => (
                    <Rect
                      key={at}
                      x={bar.x}
                      y={segment.y}
                      width={bar.width}
                      height={segment.height}
                      fill={categoryLook(segment.slice, categoriesById, tokens).mark}
                    />
                  ))
                )}
                {bar.broken ? (
                  <Path
                    d={`M${bar.x - 2} ${bar.broken.slashY + 4} L${bar.x + bar.width + 2} ${bar.broken.slashY - 3} M${bar.x - 2} ${bar.broken.slashY + 10} L${bar.x + bar.width + 2} ${bar.broken.slashY + 3}`}
                    stroke={tokens.card}
                    strokeWidth={2.5}
                  />
                ) : null}
              </G>
              {bar.broken ? (
                <SvgText
                  x={bar.broken.labelX}
                  y={bar.broken.labelY + 4}
                  fontSize={12}
                  fontFamily={FONT_BOLD}
                  textAnchor="middle"
                  fill={tokens.foreground}
                  opacity={faded ? FADE : 1}
                >
                  {bar.broken.label}
                </SvgText>
              ) : null}
            </G>
          );
        })}
        {chart.labels.map((label) => (
          <SvgText
            key={`${label.x}-${label.text}`}
            x={label.x}
            y={label.y - 4}
            fontSize={label.size}
            fontFamily={label.strong ? FONT_BOLD : FONT}
            textAnchor="middle"
            fill={label.strong ? tokens.foreground : tokens.muted}
            opacity={label.future ? 0.6 : 1}
          >
            {label.text}
          </SvgText>
        ))}
        {chart.pill ? (
          <G>
            <Rect
              x={chart.pill.x}
              y={chart.pill.y}
              width={chart.pill.width}
              height={chart.pill.height}
              rx={10}
              fill={tokens.foreground}
            />
            <SvgText
              x={chart.pill.x + chart.pill.width / 2}
              y={chart.pill.y + 14}
              fontSize={12}
              fontFamily={FONT_BOLD}
              textAnchor="middle"
              fill={tokens.card}
            >
              {chart.pill.text}
            </SvgText>
          </G>
        ) : null}
      </Svg>
      {chart.bars.map((bar, index) => (
        <Press
          key={index}
          testID={tid('home', 'by-category', 'bar', String(index))}
          accessibilityRole="button"
          accessibilityLabel={`${buckets[index]!.head}, ${formatMoney(buckets[index]!.totalMinor, currency)}`}
          accessibilityState={{ selected: pick === index }}
          pressedClassName="bg-transparent"
          pressedScale={1}
          onPress={() => onPick(index)}
          style={{ position: 'absolute', left: bar.slotX, top: 0, width: bar.slotWidth, height: chart.height }}
        />
      ))}
    </View>
  );
}

function Row({
  bubble,
  name,
  share,
  amount,
  tail,
}: {
  bubble: { icon: Parameters<typeof TintBubble>[0]['icon']; color: string | null };
  name: string;
  share: string;
  amount: string;
  tail?: React.ReactNode;
}) {
  return (
    <View className="h-[34px] flex-row items-center gap-2.5">
      <TintBubble
        icon={bubble.icon}
        color={bubble.color}
        size={24}
      />
      <Text
        numberOfLines={1}
        className="min-w-0 flex-1 font-display-semibold text-[14px] leading-[18px] text-foreground"
      >
        {name}
      </Text>
      <Text
        className="w-10 text-right font-display-semibold text-[13px] leading-[18px] text-muted"
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {share}
      </Text>
      <Text
        className="font-display-bold text-[15px] leading-[20px] text-foreground"
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {amount}
      </Text>
      {tail}
    </View>
  );
}

function Breakdown({
  head,
  amounts,
  categoriesById,
  currency,
  tokens,
  onClear,
}: {
  head: string;
  amounts: readonly CategoryAmount[];
  categoriesById: Readonly<Record<string, FinanceCategory>>;
  currency: string;
  tokens: ThemeTokens;
  onClear: (() => void) | null;
}) {
  const [expanded, setExpanded] = useState(false);
  const total = totalOf(amounts);
  const folded = foldSlices(amounts, 6);
  const other = folded.find((slice) => slice.kind === 'other');
  const shown = expanded ? foldSlices(amounts, Infinity) : folded.filter((slice) => slice.kind === 'category');
  const spacer = other ? <View className="w-5" /> : null;
  return (
    <Animated.View layout={LinearTransition.duration(180)}>
      <View className="flex-row items-center gap-2.5 border-t border-hairline pt-1">
        <Text
          numberOfLines={1}
          className="flex-1 font-display-bold text-[15px] leading-[32px] text-foreground"
        >
          {head}
        </Text>
        <Text
          className="font-display-bold text-[15px] leading-[32px] text-foreground"
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {formatMoney(total, currency)}
        </Text>
        {onClear ? (
          <Press
            testID={tid('home', 'by-category', 'clear')}
            accessibilityRole="button"
            accessibilityLabel="Back to the whole period"
            onPress={onClear}
            radius={{ rest: 14, pressed: 14 }}
            className="h-7 w-7 items-center justify-center bg-sand"
          >
            <IconSymbol
              name="close"
              size={14}
              color={tokens.foreground}
            />
          </Press>
        ) : null}
      </View>
      {total <= 0 ? (
        <View className="h-10 justify-center">
          <Text className="text-[14px] leading-[18px] text-muted">Nothing spent</Text>
        </View>
      ) : (
        <>
          {shown.map((slice) => {
            const look = categoryLook(slice, categoriesById, tokens);
            return (
              <Animated.View
                key={look.key}
                entering={FadeIn.duration(150)}
                exiting={FadeOut.duration(120)}
              >
                <Row
                  bubble={look}
                  name={look.name}
                  share={shareLabel(slice.amountMinor, total)}
                  amount={formatMoney(slice.amountMinor, currency)}
                  tail={spacer}
                />
              </Animated.View>
            );
          })}
          {other && !expanded ? (
            <Press
              testID={tid('home', 'by-category', 'more')}
              accessibilityRole="button"
              accessibilityState={{ expanded: false }}
              pressedClassName="bg-transparent"
              onPress={() => setExpanded(true)}
            >
              <Row
                bubble={categoryLook(other, categoriesById, tokens)}
                name={`Other, ${other.kind === 'other' ? other.count : 0} more`}
                share={shareLabel(other.amountMinor, total)}
                amount={formatMoney(other.amountMinor, currency)}
                tail={
                  <View className="w-5 items-end">
                    <IconSymbol
                      name="menu-down"
                      size={14}
                      color={tokens.ink2}
                    />
                  </View>
                }
              />
            </Press>
          ) : null}
          {other && expanded ? (
            <Press
              testID={tid('home', 'by-category', 'less')}
              accessibilityRole="button"
              accessibilityState={{ expanded: true }}
              pressedClassName="bg-transparent"
              onPress={() => setExpanded(false)}
              className="h-[34px] flex-row items-center justify-center gap-1.5"
            >
              <Text className="font-display-semibold text-[14px] text-ink-2">Show less</Text>
              <IconSymbol
                name="menu-up"
                size={14}
                color={tokens.ink2}
              />
            </Press>
          ) : null}
        </>
      )}
    </Animated.View>
  );
}

/**
 * Spent by category: stacked bars in category colours under their own period picker, then the
 * period's breakdown. A tap on a bar narrows the list to it; the x or a second tap goes back.
 */
export function CategorySpendCard({
  ledger,
  categoriesById,
  currency,
}: {
  ledger: CategoryLedger;
  categoriesById: Readonly<Record<string, FinanceCategory>>;
  currency: string;
}) {
  const tokens = useThemeTokens();
  const [period, setPeriod] = useState<BarsPeriod>('7d');
  const [pick, setPick] = useState<number | null>(null);
  const [width, setWidth] = useState(314);
  const buckets = useMemo(() => categoryBuckets(ledger, period), [ledger, period]);
  const picked = pick === null ? null : buckets[pick];
  const amounts = useMemo(() => {
    if (picked) return picked.amounts;
    const { start, end } = periodDays(ledger, period);
    return amountsBetween(ledger, start, end);
  }, [picked, ledger, period]);
  const choose = (index: number) => {
    scrubStep();
    setPick((current) => (current === index ? null : index));
  };
  return (
    <View
      accessibilityLabel="Spent by category"
      className="gap-2.5 rounded-card bg-card px-[18px] pb-3.5 pt-4"
    >
      <View className="h-[34px] flex-row items-center justify-between">
        <Text
          variant="caps"
          className="text-muted"
          accessibilityRole="header"
        >
          Spent by category
        </Text>
        <PeriodMenu
          name="by-category"
          tone="card"
          options={BARS_PERIODS}
          value={period}
          onChange={(next) => {
            setPick(null);
            setPeriod(next);
          }}
        />
      </View>
      <Animated.View
        key={period}
        entering={FadeIn.duration(180)}
        onLayout={(event) => setWidth(Math.floor(event.nativeEvent.layout.width))}
      >
        <Bars
          ledger={ledger}
          period={period}
          pick={pick}
          onPick={choose}
          categoriesById={categoriesById}
          currency={currency}
          width={width}
        />
      </Animated.View>
      <Breakdown
        key={`${period}-${pick ?? 'all'}`}
        head={picked ? picked.head : periodHead(ledger, period)}
        amounts={amounts}
        categoriesById={categoriesById}
        currency={currency}
        tokens={tokens}
        onClear={pick === null ? null : () => setPick(null)}
      />
    </View>
  );
}

