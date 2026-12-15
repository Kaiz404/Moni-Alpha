import type { CurrencyCode } from '@repo/types';
import { View } from 'react-native';

import { CategoryIcon } from '@/components/categories/category-icon';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { blockId, Bone, BoneLine } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';
import { plural, type CategoryLook } from './use-places';
import { type Place, formatMoney } from '@repo/core';

const CARD_FRAME = 'gap-3 rounded-card p-[18px]';
const CARD_BLOCK = blockId('place-card');
const HEAD_FRAME = 'flex-row items-center gap-3';
const BUTTON_FRAME = 'h-[52px]';
const NAME_TYPE = { size: 20, line: 24 };
const AMOUNT_TYPE = { size: 22, line: 26 };

type PlaceCardProps = {
  place: Place;
  look: CategoryLook;
  currency: CurrencyCode;
  sentence: string;
  onOpen: () => void;
};

/**
 * The selected place, fixed in the sheet: the owner asked for it to stay part
 * of the page rather than a card that can be swiped away (canvas thread
 * f08b2d0e). It takes its colour from the place's biggest category.
 */
export function PlaceCard({ place, look, currency, sentence, onOpen }: PlaceCardProps) {
  const tokens = useThemeTokens();
  const amount = formatMoney(place.totalMinor, currency);
  return (
    <View
      accessibilityLabel={`Selected place, ${place.name}, ${amount}`}
      accessibilityLiveRegion="polite"
      nativeID={CARD_BLOCK}
      className={`${CARD_FRAME} ${look.color ? '' : 'bg-sand'}`}
      style={look.color ? { backgroundColor: look.color } : undefined}
    >
      <View className={HEAD_FRAME}>
        <View className="h-[42px] w-[42px] items-center justify-center rounded-full bg-card">
          <CategoryIcon
            icon={look.icon}
            on={null}
          />
        </View>
        <View className="min-w-0 flex-1">
          <Text
            className={`text-[20px] leading-[24px] font-display-bold ${look.color ? 'text-on-category' : 'text-foreground'}`}
            numberOfLines={1}
          >
            {place.name}
          </Text>
          <Text
            variant="meta"
            className={look.color ? 'text-on-category' : 'text-foreground'}
            numberOfLines={1}
          >
            {`${plural(place.count, 'payment')} on ${plural(place.days, 'day')}`}
          </Text>
        </View>
        <Text
          className={`text-[22px] leading-[26px] font-display-bold ${look.color ? 'text-on-category' : 'text-foreground'}`}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {amount}
        </Text>
      </View>
      <Text
        variant="body"
        className={look.color ? 'text-on-category' : 'text-foreground'}
      >
        {sentence}
      </Text>
      <Press
        testID={tid('map', 'place-card', 'open')}
        onPress={onOpen}
        accessibilityLabel={`See ${place.name}`}
        radius={{ rest: 26, pressed: 16 }}
        pressedClassName="bg-primary-pressed"
        className={`${BUTTON_FRAME} flex-row items-center justify-center gap-1.5 bg-primary`}
      >
        <Text className="text-[15px] leading-[21px] font-display-semibold text-primary-foreground">
          See this place
        </Text>
        <IconSymbol
          name="chevron-right"
          size={20}
          color={tokens.primaryForeground}
        />
      </Press>
    </View>
  );
}

/** The selected place's card before the places load: its frame on Paper, every line blank. */
export function PlaceCardBlank() {
  return (
    <View
      accessibilityLabel="Loading"
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      nativeID={CARD_BLOCK}
      className={`${CARD_FRAME} bg-card`}
    >
      <View className={HEAD_FRAME}>
        <Bone className="h-[42px] w-[42px] rounded-full" />
        <View className="min-w-0 flex-1">
          <BoneLine
            variant={NAME_TYPE}
            width="64%"
          />
          <BoneLine
            variant="meta"
            width="48%"
          />
        </View>
        <BoneLine
          variant={AMOUNT_TYPE}
          width={84}
        />
      </View>
      <View>
        <BoneLine
          variant="body"
          width="100%"
        />
        <BoneLine
          variant="body"
          width="56%"
        />
      </View>
      <Bone className={`${BUTTON_FRAME} rounded-full`} />
    </View>
  );
}
