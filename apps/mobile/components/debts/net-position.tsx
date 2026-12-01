import { View } from 'react-native';

import { debtMoney, SIDE_WORDS } from '@/components/debts/debt-words';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import type { DebtSide, DebtSummary } from '@repo/core';

const SIDES = [
  { side: 'owed_to_me', glyph: 'arrow-bottom-left' },
  { side: 'i_owe', glyph: 'arrow-top-right' },
] as const;

/**
 * The Debts hero on the Mint field, read only (SX8-07): where the user stands overall, then a bar
 * that sizes what they are owed against what they owe, with each total under its end (D14).
 */
export function NetPosition({ summary }: { summary: DebtSummary }) {
  const tokens = useThemeTokens();
  const { netMinor, currency } = summary;
  const label =
    netMinor > 0
      ? 'Overall, you are owed'
      : netMinor < 0
        ? 'Overall, you owe'
        : summary.owedToMeMinor > 0
          ? 'Overall, you are even'
          : 'Everyone is square';
  const totals: Record<DebtSide, number> = {
    owed_to_me: summary.owedToMeMinor,
    i_owe: summary.iOweMinor,
  };
  const any = totals.owed_to_me + totals.i_owe > 0;
  return (
    <View accessibilityLabel="Where you stand">
      <View
        accessible
        accessibilityLiveRegion="polite"
        className="gap-0.5"
      >
        <Text className="text-[15px] leading-[20px] font-display-semibold text-on-field-2">
          {label}
        </Text>
        <Text
          className="text-[60px] leading-[64px] font-display-bold tracking-[-2.4px] text-on-field"
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {debtMoney(Math.abs(netMinor), currency)}
        </Text>
      </View>
      {any ? (
        <>
          <View
            importantForAccessibility="no-hide-descendants"
            className="mt-2.5 h-3 flex-row gap-1"
          >
            {totals.owed_to_me > 0 ? (
              <View
                className="rounded-full bg-mint-key"
                style={{ flex: totals.owed_to_me }}
              />
            ) : null}
            {totals.i_owe > 0 ? (
              <View
                className="rounded-full bg-on-field/55"
                style={{ flex: totals.i_owe }}
              />
            ) : null}
          </View>
          <View className="mt-2.5 flex-row justify-between">
            {SIDES.map(({ side, glyph }) => {
              const arrow = (
                <IconSymbol
                  name={glyph}
                  size={14}
                  color={tokens.onField2}
                />
              );
              return (
                <View
                  key={side}
                  accessible
                  className={side === 'i_owe' ? 'items-end' : ''}
                >
                  <View className="flex-row items-center gap-1">
                    {side === 'owed_to_me' ? arrow : null}
                    <Text className="text-[13px] leading-[18px] font-display-semibold text-on-field-2">
                      {SIDE_WORDS[side].tile}
                    </Text>
                    {side === 'i_owe' ? arrow : null}
                  </View>
                  <Text className="text-[20px] leading-[24px] font-display-bold text-on-field">
                    {debtMoney(totals[side], currency)}
                  </Text>
                </View>
              );
            })}
          </View>
        </>
      ) : null}
    </View>
  );
}
