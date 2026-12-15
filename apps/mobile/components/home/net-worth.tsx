import { View } from 'react-native';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { blockId, BoneLine } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';
import { formatMoney } from '@repo/core';

const ROW_FRAME = 'h-[22px] flex-row items-center justify-between';
const ROW_BLOCK = blockId('net-worth');

function Label() {
  return <Text className="font-display-semibold text-[15px] leading-[20px] text-on-field-2">Net worth</Text>;
}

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
        <View className={ROW_FRAME}>
          <Label />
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
      hitSlop={{ top: 13, bottom: 13 }}
      nativeID={ROW_BLOCK}
      className={ROW_FRAME}
    >
      <Label />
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

/** Net worth before the wallets load: the label, and a block where the amount lands. */
export function NetWorthBlank() {
  return (
    <View
      nativeID={ROW_BLOCK}
      className={ROW_FRAME}
    >
      <Label />
      <BoneLine
        variant={{ size: 17, line: 22 }}
        width={96}
        tone="field"
      />
    </View>
  );
}
