import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';
import { glyphOn } from '@/lib/theme/glyph-on';
import { resolveTransactionIcon } from '@/lib/transactions/icon';
import {
  type CalendarBill,
  type CalendarTile,
  compactAmount,
  formatMoney,
  weekdayShort,
} from '@repo/core';

const WEEKDAY_INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const tabular = { fontVariant: ['tabular-nums' as const] };

type CalendarGridProps = {
  monthName: string;
  totalMinor: number;
  tiles: readonly CalendarTile[];
  today: number | null;
  selected: number;
  currency: string;
  onSelect: (date: number) => void;
};

/** The month as the category-fill grid (`SX7-111`, tokens.md § Budget calendar). */
export function CalendarGrid({
  monthName,
  totalMinor,
  tiles,
  today,
  selected,
  currency,
  onSelect,
}: CalendarGridProps) {
  const weeks = Array.from({ length: tiles.length / 7 }, (_, week) =>
    tiles.slice(week * 7, week * 7 + 7),
  );
  return (
    <View
      accessibilityLabel={`${monthName} calendar. Tap a day`}
      className="rounded-card bg-card p-4"
    >
      <View className="h-[30px] flex-row items-center justify-between">
        <Text
          variant="caps"
          className="text-muted"
        >
          {monthName}
        </Text>
        <Text
          className="text-[13px] leading-[18px] font-display-bold text-foreground"
          style={tabular}
        >
          {formatMoney(totalMinor, currency)}
        </Text>
      </View>
      <View
        className="mt-3 h-[22px] flex-row gap-1"
        importantForAccessibility="no-hide-descendants"
      >
        {WEEKDAY_INITIALS.map((initial, index) => (
          <Text
            key={index}
            className="flex-1 text-center text-[11px] leading-4 font-display-semibold text-muted"
          >
            {initial}
          </Text>
        ))}
      </View>
      <View className="gap-1">
        {weeks.map((week, row) => (
          <View
            key={row}
            className="flex-row gap-1"
          >
            {week.map((tile) => (
              <Tile
                key={tile.day}
                tile={tile}
                today={tile.kind !== 'outside' && today === tile.date}
                selected={tile.kind !== 'outside' && selected === tile.date}
                currency={currency}
                onSelect={onSelect}
              />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

function Tile({
  tile,
  today,
  selected,
  currency,
  onSelect,
}: {
  tile: CalendarTile;
  today: boolean;
  selected: boolean;
  currency: string;
  onSelect: (date: number) => void;
}) {
  const tokens = useThemeTokens();
  if (tile.kind === 'outside') {
    return (
      <View
        className="aspect-square flex-1 rounded-[11px] bg-calendar-outside"
        importantForAccessibility="no-hide-descendants"
      >
        <DayNumber
          date={tile.date}
          className="font-display text-on-calendar-outside"
        />
      </View>
    );
  }
  const spent = tile.kind === 'counted' ? tile.spentMinor : 0;
  const due = tile.bill?.bill;
  const label = [
    `${weekdayShort(tile.day)} ${tile.date}`,
    spent > 0 ? `spent ${formatMoney(spent, currency)}` : null,
    tile.kind === 'counted' && spent > 0 && tile.overPace ? 'over pace' : null,
    due ? `${due.name} ${formatMoney(due.amountMinor, due.currency)} is due` : null,
    today ? 'today' : null,
  ]
    .filter(Boolean)
    .join(', ');
  const numberTone = today
    ? 'font-display-bold text-deep-mint'
    : tile.kind === 'ahead'
      ? 'font-display text-muted'
      : selected
        ? 'font-display-bold text-foreground'
        : 'font-display-semibold text-foreground';
  return (
    <Press
      testID={tid('budget', 'calendar', 'day', tile.date)}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={() => onSelect(tile.date)}
      pressedClassName="bg-hairline"
      className={`aspect-square flex-1 overflow-hidden rounded-[11px] ${tile.kind === 'ahead' ? 'border-[1.25px] border-sand-light bg-card' : 'bg-sand-light'}`}
    >
      {tile.kind === 'counted' ? (
        <View
          pointerEvents="none"
          className="absolute inset-0 flex-col-reverse"
        >
          {tile.bands.map((band, index) => (
            <View
              key={band.categoryId ?? 'none'}
              className={`${band.color ? '' : 'bg-inactive'} ${index > 0 ? 'border-b border-card' : ''}`}
              style={[
                { height: `${band.height * 100}%` },
                band.color ? { backgroundColor: band.color } : null,
              ]}
            />
          ))}
        </View>
      ) : null}
      {tile.kind === 'counted' && tile.overflow ? (
        <Svg
          pointerEvents="none"
          width={16}
          height={9}
          style={{ position: 'absolute', top: 6, right: 2 }}
        >
          {[0, 5].map((shift) => (
            <Path
              key={shift}
              d={`M${1 + shift} 7 l7 -5`}
              stroke={tokens.card}
              strokeWidth={2}
              strokeLinecap="round"
            />
          ))}
        </Svg>
      ) : null}
      <DayNumber
        date={tile.date}
        className={numberTone}
      />
      <View
        pointerEvents="none"
        className="absolute inset-x-0 bottom-1 items-center"
      >
        {tile.kind === 'counted' && spent > 0 ? (
          <AmountPill
            label={compactAmount(spent)}
            over={tile.overPace}
          />
        ) : tile.bill ? (
          <BillMark bill={tile.bill} />
        ) : tile.kind === 'counted' ? (
          <View className="h-[18px] w-[18px] items-center justify-center rounded-full bg-primary-muted">
            <IconSymbol
              name="check"
              size={12}
              color={tokens.deepMint}
            />
          </View>
        ) : null}
      </View>
      {selected ? (
        <View
          pointerEvents="none"
          className="absolute inset-0 rounded-[11px] border-[2.5px] border-foreground"
        />
      ) : null}
    </Press>
  );
}

function DayNumber({ date, className }: { date: number; className: string }) {
  return (
    <Text
      className={`absolute left-[7px] top-[3px] text-[11px] leading-[14px] ${className}`}
      style={tabular}
    >
      {date}
    </Text>
  );
}

/** Whole money on a Paper capsule, Coral over the pace; 7 + 6.4 a character wide. */
function AmountPill({ label, over }: { label: string; over: boolean }) {
  return (
    <View
      className="mb-px h-[15px] items-center justify-center rounded-full bg-card"
      style={{ width: 7 + 6.4 * label.length }}
    >
      <Text
        className={`text-[10px] leading-[13px] font-display-bold ${over ? 'text-coral' : 'text-foreground'}`}
        style={tabular}
      >
        {label}
      </Text>
    </View>
  );
}

function BillMark({ bill }: { bill: CalendarBill }) {
  const tokens = useThemeTokens();
  return (
    <View
      className={`h-[18px] w-[18px] items-center justify-center rounded-full ${bill.color ? '' : 'bg-sand'}`}
      style={bill.color ? { backgroundColor: bill.color } : null}
    >
      <IconSymbol
        name={resolveTransactionIcon(bill.icon, 'expense')}
        size={11}
        color={bill.color ? glyphOn(bill.color) : tokens.foreground}
      />
    </View>
  );
}
