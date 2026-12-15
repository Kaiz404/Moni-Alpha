import type { CurrencyCode } from '@repo/types';
import { View } from 'react-native';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { ListCard } from '@/components/ui/list-card';
import { Press } from '@/components/ui/press';
import { blockId, Bone, BoneLine } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { TintBubble } from '@/components/ui/transaction-row';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';
import { placeCategoryLine, plural, type CategoryLook } from './use-places';
import { placesTotal, type Place, formatMoney } from '@repo/core';

type TopPlacesProps = {
  places: Place[];
  currency: CurrencyCode;
  look: (categoryId: string | null) => CategoryLook;
  onOpen: (place: Place) => void;
  /** The dashed line under the heading when the filters leave no place. */
  emptyLine: string;
};

const ROOT_FRAME = 'gap-3.5 pt-2.5';
const HEAD_FRAME = 'flex-row items-baseline justify-between';
const HEAD_BLOCK = blockId('top-places-head');
const ROW_FRAME = 'flex-row items-center gap-3.5 py-3 pl-[18px] pr-3';
const ROW_BLOCK = blockId('place-row');

function Heading() {
  return (
    <Text
      variant="sectionTitle"
      className="text-foreground"
      accessibilityRole="header"
    >
      Top places
    </Text>
  );
}

export function TopPlaces({ places, currency, look, onOpen, emptyLine }: TopPlacesProps) {
  const tokens = useThemeTokens();
  return (
    <View className={ROOT_FRAME}>
      <View
        nativeID={HEAD_BLOCK}
        className={HEAD_FRAME}
      >
        <Heading />
        {places.length ? (
          <Text
            variant="meta"
            className="text-muted"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {`${formatMoney(placesTotal(places), currency)} at ${plural(places.length, 'place')}`}
          </Text>
        ) : null}
      </View>
      {places.length === 0 ? (
        <View className="rounded-tile border-[1.5px] border-dashed border-hairline p-[18px]">
          <Text
            variant="body"
            className="text-ink-2"
          >
            {emptyLine}
          </Text>
        </View>
      ) : null}
      {places.length ? <ListCard>
        {places.map((place) => {
          const top = look(place.categories[0]?.categoryId ?? null);
          const meta = placeCategoryLine(place, look);
          const amount = formatMoney(place.totalMinor, currency);
          return (
            <Press
              key={place.id}
              testID={tid('map', 'top-place', place.id)}
              accessibilityLabel={`${place.name}, ${meta}, ${amount}`}
              onPress={() => onOpen(place)}
              nativeID={ROW_BLOCK}
              className={ROW_FRAME}
            >
              <TintBubble
                icon={top.icon}
                color={top.color}
              />
              <View className="min-w-0 flex-1">
                <Text
                  variant="rowTitle"
                  className="text-foreground"
                  numberOfLines={1}
                >
                  {place.name}
                </Text>
                <Text
                  variant="meta"
                  className="text-muted"
                  numberOfLines={1}
                >
                  {meta}
                </Text>
              </View>
              <Text
                variant="rowTitle"
                className="text-foreground"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {amount}
              </Text>
              <IconSymbol
                name="chevron-right"
                size={20}
                color={tokens.muted}
              />
            </Press>
          );
        })}
      </ListCard> : null}
    </View>
  );
}

const BLANK_ROWS = [
  { name: '56%', meta: '40%' },
  { name: '44%', meta: '34%' },
  { name: '50%', meta: '38%' },
  { name: '40%', meta: '30%' },
] as const;

/** Top places before the places load: the heading, then four rows blank. */
export function TopPlacesBlank() {
  const tokens = useThemeTokens();
  return (
    <View className={ROOT_FRAME}>
      <View
        nativeID={HEAD_BLOCK}
        className={HEAD_FRAME}
      >
        <Heading />
        <BoneLine
          variant="meta"
          width={112}
        />
      </View>
      <ListCard>
        {BLANK_ROWS.map((widths, index) => (
          <View
            key={index}
            nativeID={ROW_BLOCK}
            className={ROW_FRAME}
          >
            <Bone className="h-[42px] w-[42px] rounded-full" />
            <View className="min-w-0 flex-1">
              <BoneLine
                variant="rowTitle"
                width={widths.name}
              />
              <BoneLine
                variant="meta"
                width={widths.meta}
              />
            </View>
            <BoneLine
              variant="rowTitle"
              width={64}
            />
            <IconSymbol
              name="chevron-right"
              size={20}
              color={tokens.muted}
            />
          </View>
        ))}
      </ListCard>
    </View>
  );
}
