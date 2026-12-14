import { router, useFocusEffect, useScrollToTop } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  type ScrollViewInstance,
} from 'react-native';

import {
  BillsList,
  type BillLook,
} from '@/components/budget/bills-list';
import { BudgetRings } from '@/components/budget/budget-rings';
import { CalendarView } from '@/components/budget/calendar-view';
import { MerchantList } from '@/components/budget/merchant-list';
import { openSpending } from '@/components/budget/open-spending';
import { ReportRow } from '@/components/budget/report-row';
import {
  CategoryRing,
  RingBlur,
  SpentCentre,
  useRingBlur,
} from '@/components/budget/category-ring';
import {
  useBudgetData,
  useBudgetMonth,
} from '@/components/budget/use-budget';
import { openCaptureChooser } from '@/components/nav/capture-chooser';
import { useTabBarClearance } from '@/components/nav/tab-bar';
import { SyncBanner } from '@/components/providers/sync-banner';
import { Button } from '@/components/ui/button';
import { EmptyTile } from '@/components/ui/empty-tile';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ListCard } from '@/components/ui/list-card';
import { Page, PageScroll } from '@/components/ui/page';
import { Press } from '@/components/ui/press';
import { Segmented } from '@/components/ui/segmented';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import {
  lastPaymentBySeries,
  firstSpendMonth,
  spendMonths,
  spendSlices,
  type MoneyMonth,
  buildReport,
  formatMoney,
  monthName,
  monthShort,
} from '@repo/core';
import { openSheet } from '@/lib/sheet/sheet-store';
import { pageOf, yearMonthGrid } from '@/lib/dates/grid-pages';
import { tid } from '@/lib/test-ids';
import { deviceCalendar } from '@/lib/dates/device-calendar';

type BudgetView = 'month' | 'calendar';

const VIEWS = [
  { value: 'month', label: 'Month' },
  { value: 'calendar', label: 'Calendar' },
] as const;

export default function BudgetScreen() {
  const scroll = useRef<ScrollViewInstance>(null);
  useScrollToTop(scroll);
  const ringBlur = useRingBlur();
  useFocusEffect(useCallback(() => ringBlur.blur, [ringBlur.blur]));
  const tokens = useThemeTokens();
  const clearance = useTabBarClearance();
  const data = useBudgetData();
  const current = deviceCalendar.monthKey(data.now);
  const [chosen, setChosen] = useState<string | null>(null);
  const month = chosen ?? current;
  const [view, setView] = useState<BudgetView>('month');
  const budget = useBudgetMonth(data, month);
  const months = useMemo(
    () =>
      spendMonths(
        data.transactions,
        data.currency,
        data.now,
        deviceCalendar,
      ),
    [data.transactions, data.currency, data.now],
  );
  const firstMonth = useMemo(
    () =>
      firstSpendMonth(
        data.transactions,
        data.currency,
        data.now,
        deviceCalendar,
      ),
    [data.transactions, data.currency, data.now],
  );
  const categoriesById = useMemo(
    () =>
      Object.fromEntries(
        data.categories.map((category) => [category.id, category]),
      ),
    [data.categories],
  );

  const chooseMonth = async () => {
    const layout = yearMonthGrid(
      firstMonth < month ? firstMonth : month,
      current,
    );
    const picked = await openSheet({
      kind: 'gridPicker',
      title: 'Choose month',
      layout,
      selected: month,
      startPage: pageOf(layout, month),
    });
    if (picked) setChosen(picked === current ? null : picked);
  };

  return (
    <Page
      headerScrolls
      screen="budget"
      kind="tabRoot"
      title="Budget"
      trailing={
        data.wallets.length ? (
          <Press
            testID={tid('budget', 'month')}
            onPress={chooseMonth}
            accessibilityLabel={`Month: ${monthName(month)} ${month.slice(0, 4)}. Change month`}
            accessibilityHint="Opens a picker"
            radius={{ rest: 22, pressed: 16 }}
            pressedClassName="bg-hairline"
            className="h-11 flex-row items-center gap-1 bg-sand pl-4 pr-3"
          >
            <Text className="text-[15px] leading-[21px] font-display-semibold text-foreground">
              {monthName(month)}
            </Text>
            <IconSymbol
              name="chevron-down"
              size={18}
              color={tokens.foreground}
            />
          </Press>
        ) : null
      }
    >
      <RingBlur.Provider value={ringBlur.scope}>
        <PageScroll
          ref={scroll}
          {...ringBlur.pageProps}
          className="flex-1"
          contentContainerClassName="gap-3 px-5"
          contentContainerStyle={{ paddingBottom: clearance }}
          showsVerticalScrollIndicator={false}
        >
          <SyncBanner screen="budget" />
          {!data.wallets.length ? (
            <EmptyTile
              icon="wallet-outline"
              title="Start with one wallet"
              body="A bank account, an e-wallet or the cash in your pocket."
              action={{
                testID: tid('budget', 'add-a-wallet'),
                label: 'Add a wallet',
                icon: 'plus',
                onPress: () => router.push('/wallet/new'),
              }}
            />
          ) : (
            <>
              <Segmented
                screen="budget"
                name="view"
                options={VIEWS}
                value={view}
                onChange={setView}
                accessibilityLabel="Budget view"
              />
              {view === 'month' ? (
                <MonthView
                  budget={budget}
                  data={data}
                  monthsSpent={months}
                />
              ) : (
                <CalendarView
                  month={budget}
                  transactions={data.transactions}
                  categoriesById={categoriesById}
                  walletNames={data.walletNames}
                  bills={data.bills}
                  aliases={data.aliases}
                />
              )}
            </>
          )}
        </PageScroll>
      </RingBlur.Provider>
    </Page>
  );
}

function MonthView({
  budget,
  data,
  monthsSpent,
}: {
  budget: MoneyMonth;
  data: ReturnType<typeof useBudgetData>;
  monthsSpent: { month: string; spentMinor: number }[];
}) {
  const { currency } = budget;
  const name = monthName(budget.month);
  const sentence = budget.words.budgetLine;
  const looks = useMemo(() => {
    const latest = lastPaymentBySeries(data.transactions);
    const categories = Object.fromEntries(
      data.categories.map((category) => [category.id, category]),
    );
    const result: Record<string, BillLook> = {};
    for (const bill of budget.billsDue) {
      const payment = latest.get(bill.seriesKey);
      const category = payment?.categoryId
        ? categories[payment.categoryId]
        : undefined;
      result[bill.seriesKey] = {
        wallet: payment
          ? (data.walletNames[payment.walletId] ?? null)
          : null,
        icon: category?.icon ?? null,
        color: category?.color ?? null,
      };
    }
    return result;
  }, [
    budget.billsDue,
    data.transactions,
    data.categories,
    data.walletNames,
  ]);

  const history = monthsSpent
    .filter((item) => item.month < budget.month)
    .slice(0, 3);
  const emptyBody =
    history.length === 3
      ? `You spent about ${formatMoney(
          history.reduce((sum, item) => sum + item.spentMinor, 0) / 3,
          currency,
        )} a month from ${monthName(history[2].month)} to ${monthName(history[0].month)}. Set budgets and Moni starts each category from there.`
      : "Set one to see what's left as you spend.";
  const firstExpense = budget.isCurrent && budget.spentMinor === 0;
  const slices = useMemo(
    () =>
      spendSlices(
        data.transactions,
        budget.month,
        currency,
        data.everyCategory,
        deviceCalendar,
      ).map((slice) => ({ ...slice, amountMinor: slice.spentMinor })),
    [data.transactions, budget.month, currency, data.everyCategory],
  );
  const report = useMemo(
    () =>
      buildReport({
        month: budget.month,
        currency,
        transactions: data.transactions,
        categories: data.everyCategory,
        aliases: data.aliases,
        calendar: deviceCalendar,
      }),
    [
      budget.month,
      currency,
      data.transactions,
      data.everyCategory,
      data.aliases,
    ],
  );

  return (
    <View className="gap-3">
      <View
        accessibilityLabel={`Spent in ${name}`}
        className="gap-2 rounded-card bg-card px-[18px] py-3.5"
      >
        <Text
          variant="caps"
          className="text-muted"
        >
          {`Spent in ${name}`}
        </Text>
        <CategoryRing
          testID={tid('budget', 'spend-ring')}
          slices={slices}
          currency={currency}
          month={budget.month}
          of="spending"
          centre={
            <SpentCentre
              totalMinor={budget.spentMinor}
              budgetMinor={budget.budgetMinor}
              currency={currency}
              monthName={name}
            />
          }
        />
        {sentence ? (
          <Text
            testID={tid('budget', 'left')}
            variant="meta"
            className="text-ink-2"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {sentence}
          </Text>
        ) : null}
        {firstExpense ? (
          <View className="items-start gap-2 pt-1">
            <Text
              variant="meta"
              className="text-ink-2"
            >
              Add one with the +, or let Moni read your alerts.
            </Text>
            <Button
              testID={tid('budget', 'add-expense')}
              label="Add an expense"
              icon="plus"
              variant="secondary"
              onPress={() => void openCaptureChooser()}
            />
          </View>
        ) : null}
      </View>
      <View className="mt-2">
        <BudgetRings
          budgeted={budget.budgeted}
          unbudgeted={budget.unbudgeted}
          currency={currency}
          month={budget.month}
          emptyBody={emptyBody}
        />
      </View>
      {budget.isCurrent ? (
        <View className="mt-2">
          <BillsList
            bills={budget.billsDue}
            looks={looks}
            now={data.now}
            currency={currency}
            monthEnd={`${budget.daysInMonth} ${monthShort(budget.month)}`}
            onOpen={(bill) =>
              router.push({
                pathname: '/bill/[seriesKey]',
                params: { seriesKey: bill.seriesKey },
              })
            }
            onAdd={() => router.push('/bill/new')}
          />
        </View>
      ) : null}
      {report.categories.length ? (
        <View className="mt-2 gap-2">
          <Text
            variant="sectionTitle"
            className="text-foreground"
            accessibilityRole="header"
          >
            By category
          </Text>
          <ListCard>
            {report.categories.map((row) => (
              <ReportRow
                key={row.categoryId ?? 'none'}
                testID={tid(
                  'budget',
                  'by-category',
                  row.categoryId ?? 'none',
                )}
                icon={row.icon}
                color={row.color}
                title={row.name}
                amount={formatMoney(row.spentMinor, currency)}
                onPress={() =>
                  openSpending(
                    { kind: 'category', categoryId: row.categoryId },
                    budget.month,
                  )
                }
              />
            ))}
          </ListCard>
        </View>
      ) : null}
      {report.merchants.length ? (
        <View className="mt-2">
          <MerchantList
            merchants={report.merchants}
            note={
              report.merchantCount > report.merchants.length
                ? `${report.merchantCount} merchants`
                : undefined
            }
            currency={currency}
            walletNames={data.walletNames}
            look={(merchant) => merchant}
            onOpen={(merchant) =>
              openSpending(
                { kind: 'merchant', name: merchant.name },
                budget.month,
              )
            }
            onSeeAll={() =>
              router.push({
                pathname: '/budget/merchants',
                params: { month: budget.month },
              })
            }
          />
        </View>
      ) : null}
    </View>
  );
}
