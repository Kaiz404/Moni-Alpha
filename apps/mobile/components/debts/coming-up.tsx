import { router } from 'expo-router';
import { View } from 'react-native';

import { debtMoney } from '@/components/debts/debt-words';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ListCard } from '@/components/ui/list-card';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';
import { type ComingUpRow, dayOfMonth, dueWords, parseDayKey, weekdayShort } from '@repo/core';

/** Debts with a due date on a plain Paper card (SX8-07); each row opens its debt, where the actions live. */
export function ComingUp({ rows }: { rows: ComingUpRow[] }) {
  if (rows.length === 0) return null;
  return (
    <View accessibilityLabel="Coming up">
      <ListCard>
        <View className="px-[18px] pb-0.5 pt-3.5">
          <Text
            variant="caps"
            className="text-muted"
            accessibilityRole="header"
          >
            Coming up
          </Text>
        </View>
        {rows.map((row) => (
          <Row
            key={row.line.debt.id}
            row={row}
          />
        ))}
      </ListCard>
    </View>
  );
}

function Row({ row }: { row: ComingUpRow }) {
  const tokens = useThemeTokens();
  const { line, dueDate, daysLeft } = row;
  const {
    id,
    counterpartyName: name,
    direction,
    note,
    currency,
  } = line.debt;
  const due = parseDayKey(dueDate);
  const amount = debtMoney(line.balanceMinor, currency);
  const title =
    direction === 'i_owe'
      ? `Pay ${name} ${amount}`
      : `${name} pays ${amount}`;
  const meta = [dueWords(daysLeft), note].filter(Boolean).join(', ');
  return (
    <Press
      testID={tid('debts', 'coming-up', id)}
      accessibilityLabel={`${title}, ${meta}`}
      className="min-h-16 flex-row items-center gap-3 py-2 pl-4 pr-3.5"
      onPress={() =>
        router.push({ pathname: '/debt/[id]', params: { id } })
      }
    >
      <View className="h-12 w-11 items-center justify-center rounded-[14px] bg-sand">
        <Text className="text-[11px] leading-[13px] font-display-bold text-muted">
          {due ? weekdayShort(due).toUpperCase() : ''}
        </Text>
        <Text className="text-[19px] leading-[22px] font-display-bold text-foreground">
          {due ? dayOfMonth(due) : ''}
        </Text>
      </View>
      <View className="min-w-0 flex-1">
        <Text
          variant="rowTitle"
          className="text-foreground"
          numberOfLines={1}
        >
          {title}
        </Text>
        <Text
          variant="meta"
          className="text-muted"
          numberOfLines={1}
        >
          {meta}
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
