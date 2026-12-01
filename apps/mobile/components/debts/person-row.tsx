import { router } from 'expo-router';
import { View } from 'react-native';

import { SIDE_WORDS } from '@/components/debts/debt-words';
import { PersonAvatar } from '@/components/debts/person-avatar';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';
import { type DebtLine, dateLabel, formatMoney } from '@repo/core';
import { deviceCalendar } from '@/lib/dates/device-calendar';

/** One open debt in the Debts list, by what it is for or else when it started; the whole row opens its page. */
export function PersonRow({ line }: { line: DebtLine }) {
  const tokens = useThemeTokens();
  const {
    id,
    counterpartyName: name,
    direction,
    currency,
  } = line.debt;
  const words = SIDE_WORDS[direction];
  const amount = formatMoney(line.balanceMinor, currency);
  const ink =
    direction === 'owed_to_me' ? 'text-deep-mint' : 'text-foreground';
  return (
    <Press
      testID={tid('debts', 'person', id)}
      accessibilityLabel={
        direction === 'owed_to_me'
          ? `${name} owes you ${amount}`
          : `You owe ${name} ${amount}`
      }
      className="min-h-[66px] flex-row items-center gap-3 py-3 pl-4 pr-3.5"
      onPress={() =>
        router.push({ pathname: '/debt/[id]', params: { id } })
      }
    >
      <PersonAvatar name={name} />
      <View className="min-w-0 flex-1">
        <Text
          variant="rowTitle"
          className="text-foreground"
          numberOfLines={1}
        >
          {name}
        </Text>
        <Text
          variant="meta"
          className="text-muted"
          numberOfLines={1}
        >
          {line.debt.note ??
            `${line.noted ? words.noted : words.started} ${dateLabel(
              deviceCalendar.dayKey(line.startedAt),
              deviceCalendar.dayKey(new Date()),
            )}`}
        </Text>
      </View>
      <View className="items-end">
        <Text
          variant="rowTitle"
          className={ink}
        >
          {amount}
        </Text>
        <Text
          variant="meta"
          className={ink}
        >
          {words.rowSuffix}
        </Text>
      </View>
      <IconSymbol
        name="chevron-right"
        size={20}
        color={tokens.muted}
      />
    </Press>
  );
}
