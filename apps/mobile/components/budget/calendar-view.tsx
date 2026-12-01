import type { MerchantAlias, UpcomingBill } from '@repo/types';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { CalendarGrid } from '@/components/budget/calendar-grid';
import { openSpending } from '@/components/budget/open-spending';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ListCard } from '@/components/ui/list-card';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { TintBubble, TransactionRow } from '@/components/ui/transaction-row';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { deviceCalendar } from '@/lib/dates/device-calendar';
import { tid } from '@/lib/test-ids';
import { resolveTransactionIcon } from '@/lib/transactions/icon';
import {
  budgetCalendar,
  calendarDayLine,
  calendarPace,
  dayKeyOf,
  type CalendarTile,
  type FinanceCategory,
  type FinanceTransaction,
  formatMoney,
  merchantName,
  monthName,
  type MoneyMonth,
  monthShort,
  monthSpend,
  transactionRow,
  weekdayShort,
} from '@repo/core';

/** The picked day shows this many payments, then links to the rest. */
const DAY_ROWS = 3;

type CalendarViewProps = {
  month: MoneyMonth;
  transactions: readonly FinanceTransaction[];
  categoriesById: Record<string, FinanceCategory>;
  walletNames: Record<string, string>;
  bills: readonly UpcomingBill[];
  aliases: readonly Pick<MerchantAlias, 'rawKey' | 'displayName'>[];
};

type MonthTile = Exclude<CalendarTile, { kind: 'outside' }>;

/** The Calendar side of the Budget tab: the category-fill grid and the picked day's payments. */
export function CalendarView({
  month,
  transactions,
  categoriesById,
  walletNames,
  bills,
  aliases,
}: CalendarViewProps) {
  const tokens = useThemeTokens();
  const { currency } = month;
  const today = month.isCurrent ? month.throughDay : null;
  const [picked, setPicked] = useState<{ month: string; date: number } | null>(null);
  const selected = picked?.month === month.month ? picked.date : month.throughDay;
  const [year, monthNumber] = month.month.split('-').map(Number) as [number, number];

  const spend = useMemo(
    () =>
      monthSpend(transactions, month.month, currency, deviceCalendar).map((transaction) =>
        transaction.merchant
          ? { ...transaction, merchant: merchantName(transaction.merchant, aliases) }
          : transaction,
      ),
    [transactions, aliases, month.month, currency],
  );
  const pace = useMemo(
    () =>
      calendarPace({
        evenPaceMinor: month.evenPaceMinor,
        transactions,
        currency,
        through: dayKeyOf(year, monthNumber, month.throughDay),
        calendar: deviceCalendar,
      }),
    [month.evenPaceMinor, transactions, currency, year, monthNumber, month.throughDay],
  );
  const tiles = useMemo(
    () =>
      budgetCalendar({
        month: month.month,
        throughDay: month.throughDay,
        spend,
        categoriesById,
        paceMinor: pace,
        bills: month.isCurrent ? bills.filter((bill) => bill.currency === currency) : [],
        calendar: deviceCalendar,
      }),
    [month.month, month.throughDay, month.isCurrent, spend, categoriesById, pace, bills, currency],
  );

  const tile = tiles.find(
    (item): item is MonthTile => item.kind !== 'outside' && item.date === selected,
  )!;
  const rows = spend
    .filter((transaction) => deviceCalendar.dayKey(transaction.transactionDate) === tile.day)
    .sort((a, b) => Number(b.amountMinor) - Number(a.amountMinor));
  const due = tile.kind === 'ahead' ? tile.bill : null;
  const title = `${weekdayShort(tile.day)} ${tile.date} ${monthShort(month.month)}`;
  const total = due ? due.bill.amountMinor : tile.kind === 'counted' ? tile.spentMinor : 0;
  const lookup = { categoriesById, walletNames };
  const dueWallet = due?.bill.walletId ? walletNames[due.bill.walletId] : undefined;

  return (
    <View className="gap-6">
      <CalendarGrid
        monthName={monthName(month.month)}
        totalMinor={month.spentMinor}
        tiles={tiles}
        today={today}
        selected={selected}
        currency={currency}
        onSelect={(date) => setPicked({ month: month.month, date })}
      />
      <View
        className="gap-2.5"
        accessibilityLiveRegion="polite"
      >
        <View className="px-1">
          <View className="flex-row items-baseline justify-between">
            <Text
              className="text-[20px] leading-[26px] font-display-bold text-foreground"
              accessibilityRole="header"
            >
              {title}
            </Text>
            <Text
              className="text-[20px] leading-[26px] font-display-bold text-foreground"
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {formatMoney(total, currency)}
            </Text>
          </View>
          <Text
            variant="meta"
            className="text-ink-2"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {calendarDayLine(tile, rows.length, pace, currency)}
          </Text>
        </View>
        {rows.length ? (
          <ListCard>
            {rows.slice(0, DAY_ROWS).map((transaction) => (
              <TransactionRow
                key={transaction.id}
                testID={tid('budget', 'day', 'row', transaction.id)}
                row={transactionRow(transaction, lookup)}
                metaLead="category"
                onPress={() =>
                  router.push({
                    pathname: '/transaction/[id]',
                    params: { id: transaction.id },
                  })
                }
              />
            ))}
            {rows.length > DAY_ROWS ? (
              <Press
                testID={tid('budget', 'day', 'all')}
                accessibilityLabel={`All ${rows.length} on ${title}`}
                onPress={() => openSpending({ kind: 'day', day: tile.day }, month.month)}
                className="min-h-12 flex-row items-center gap-1 px-4"
              >
                <Text className="text-[15px] leading-5 font-display-bold text-deep-mint">
                  {`All ${rows.length} on ${title}`}
                </Text>
                <IconSymbol
                  name="chevron-right"
                  size={18}
                  color={tokens.deepMint}
                />
              </Press>
            ) : null}
          </ListCard>
        ) : due ? (
          <ListCard>
            <View className="min-h-[66px] flex-row items-center gap-3.5 px-[18px] py-3">
              <TintBubble
                icon={resolveTransactionIcon(due.icon, 'expense')}
                color={due.color}
              />
              <View className="min-w-0 flex-1">
                <Text
                  variant="rowTitle"
                  className="text-foreground"
                  numberOfLines={1}
                >
                  {due.bill.name}
                </Text>
                {dueWallet ? (
                  <Text
                    variant="meta"
                    className="text-muted"
                    numberOfLines={1}
                  >
                    {dueWallet}
                  </Text>
                ) : null}
              </View>
              <Text
                variant="rowTitle"
                className="text-foreground"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {formatMoney(due.bill.amountMinor, due.bill.currency)}
              </Text>
            </View>
          </ListCard>
        ) : null}
      </View>
    </View>
  );
}
