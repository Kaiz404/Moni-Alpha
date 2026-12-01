import { View } from 'react-native';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';
import { formatMoney } from '@repo/core';

/** Net worth on the Mint field: main-currency wallets only. Opens Wallets; on first run it explains itself instead. */
export function NetWorth({
  amountMinor,
  currency,
  firstRun,
  onPress,
}: {
  amountMinor: number;
  currency: string;
  firstRun: boolean;
  onPress: () => void;
}) {
  const tokens = useThemeTokens();
  const amount = formatMoney(amountMinor, currency);
  if (firstRun)
    return (
      <View className="gap-0.5">
        <View className="h-[22px] flex-row items-center justify-between">
          <Text className="font-display-semibold text-[15px] leading-[20px] text-on-field-2">Net worth</Text>
          <Text
            testID={tid('home', 'net-worth', 'amount')}
            className="font-display-bold text-[17px] leading-[22px] text-on-field-2"
          >
            {amount}
          </Text>
        </View>
        <Text
          variant="body"
          className="text-on-field"
        >
          Add a wallet and Moni adds up what you have.
        </Text>
      </View>
    );
  return (
    <Press
      testID={tid('home', 'net-worth')}
      accessibilityLabel={`Net worth ${amount}, open wallets`}
      onPress={onPress}
      pressedClassName="bg-transparent"
      hitSlop={{ top: 11, bottom: 11 }}
      className="h-[22px] flex-row items-center justify-between"
    >
      <Text className="font-display-semibold text-[15px] leading-[20px] text-on-field-2">Net worth</Text>
      <View className="flex-row items-center gap-0.5">
        <Text
          testID={tid('home', 'net-worth', 'amount')}
          className="font-display-bold text-[17px] leading-[22px] text-on-field"
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {amount}
        </Text>
        <IconSymbol
          name="chevron-right"
          size={18}
          color={tokens.onField}
        />
      </View>
    </Press>
  );
}
