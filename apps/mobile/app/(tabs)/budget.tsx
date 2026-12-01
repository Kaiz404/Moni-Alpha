import { router, useFocusEffect, useScrollToTop } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';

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
  MonthRing,
  RingBlur,
  SpentCentre,
  useRingBlur,
  type RingSlice,
} from '@/components/budget/month-ring';
import {
  useBudgetData,
  useBudgetMonth,
} from '@/components/budget/use-budget';
import { useFieldBand } from '@/components/home/mint-field';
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
import { withAlpha } from '@/lib/theme/glyph-on';
import { pageOf, yearMonthGrid } from '@/lib/dates/grid-pages';
import { tid } from '@/lib/test-ids';
import { deviceCalendar } from '@/lib/dates/device-calendar';

type BudgetView = 'month' | 'calendar';

/** The Mint field's flat edge sits 22 under the band (`SX8-01`); the sheet's first row 14 under it. */
const EDGE_UNDER_BAND = 22;
const SHEET_UNDER_EDGE = 14;
const RING_SIZE = 196;

const VIEWS = [
  { value: 'month', label: 'Month' },
  { value: 'calendar', label: 'Calendar' },
] as const;

export default function BudgetScreen() {
  const scroll = useRef<ScrollView>(null);
  useScrollToTop(scroll);
  const ringBlur = useRingBlur();
  useFocusEffect(useCallback(() => ringBlur.blur, [ringBlur.blur]));
  const tokens = useThemeTokens();
  const clearance = useTabBarClearance();
  const field = useFieldBand(EDGE_UNDER_BAND);
  const data = useBudgetData();
  const current = deviceCalendar.monthKey(data.now);
  const [chosen, setChosen] = useState<string | null>(null);
  const month = chosen ?? current;
  const [view, setView] = useState<BudgetView>('month');
  const budget = useBudgetMonth(data, month);
  const months = useMemo(
    () => spendMonths(data.transactions, data.currency, data.now, deviceCalendar),
    [data.transactions, data.currency, data.now],
  );
  const firstMonth = useMemo(
    () => firstSpendMonth(data.transactions, data.currency, data.now, deviceCalendar),
    [data.transactions, data.currency, data.now],
  );
  const categoriesById = useMemo(
    () =>
      Object.fromEntries(
        data.categories.map((category) => [category.id, category]),
      ),
    [data.categories],
  );

  const slices = useMemo(
    () =>
      spendSlices(
        data.transactions,
        budget.month,
        budget.currency,
        data.everyCategory,
        deviceCalendar,
      ).map((slice) => ({ ...slice, amountMinor: slice.spentMinor })),
    [data.transactions, budget.month, budget.currency, data.everyCategory],
  );

  const chooseMonth = async () => {
    const layout = yearMonthGrid(firstMonth < month ? firstMonth : month, current);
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
      onField
      backdrop={field.backdrop}
      trailing={
        data.wallets.length ? (
          <Press
            testID={tid('budget', 'month')}
            onPress={chooseMonth}
            accessibilityLabel={`Month: ${monthName(month)} ${month.slice(0, 4)}. Change month`}
            accessibilityHint="Opens a picker"
            radius={{ rest: 20, pressed: 20 }}
            pressedClassName="bg-transparent"
            className="h-10 flex-row items-center gap-1.5 pl-4 pr-3"
            style={{ backgroundColor: withAlpha(tokens.onField, 0.12) }}
          >
            <Text className="text-[15px] leading-[20px] font-display-semibold text-on-field">
              {monthName(month)}
            </Text>
            <IconSymbol
              name="menu-down"
              size={16}
              color={tokens.onField2}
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
        scrollEventThrottle={32}
        onScroll={field.onScroll}
      >
        <View onLayout={field.onBandLayout}>
          {data.wallets.length ? (
            <View className="mt-0.5">
              <Segmented
                screen="budget"
                name="view"
                tone="field"
                options={VIEWS}
                value={view}
                onChange={setView}
                accessibilityLabel="Budget view"
              />
              {view === 'month' ? <MonthHero budget={budget} slices={slices} /> : null}
            </View>
          ) : null}
        </View>
        <View style={{ height: EDGE_UNDER_BAND + SHEET_UNDER_EDGE - 24 }} />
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
        ) : view === 'month' ? (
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
      </PageScroll>
      </RingBlur.Provider>
      {field.statusBar}
    </Page>
  );
}

/** The top of the Month view on the field (`SX8-01`): the month ring, then what is left in two lines. */
function MonthHero({
  budget,
  slices,
}: {
  budget: MoneyMonth;
  slices: RingSlice[];
}) {
  const name = monthName(budget.month);
  const lines = budget.words.budgetLine;
  return (
    <View className="mt-[18px] items-center gap-3">
      <MonthRing
        testID={tid('budget', 'spend-ring')}
        slices={slices}
        wholeMinor={budget.budgetMinor}
        currency={budget.currency}
        month={budget.month}
        of="spending"
        size={RING_SIZE}
        tone="field"
        centre={
          <SpentCentre
            totalMinor={budget.spentMinor}
            budgetMinor={budget.budgetMinor}
            currency={budget.currency}
            monthName={name}
          />
        }
      />
      {lines ? (
        <View
          testID={tid('budget', 'left')}
          accessible
          accessibilityLabel={[lines.head, lines.tail].filter(Boolean).join(', ')}
          className="items-center"
        >
          <Text
            className="text-center text-[17px] leading-[22px] font-display-bold text-on-field"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {lines.head}
          </Text>
          {lines.tail ? (
            <Text
              className="text-center text-[14px] leading-[19px] text-on-field-2"
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {lines.tail}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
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
          { whole: true },
        )} a month from ${monthName(history[2].month)} to ${monthName(history[0].month)}. Set budgets and Moni starts each category from there.`
      : 'Set a budget for each category and this tab shows what is left as you spend.';
  const firstExpense = budget.isCurrent && budget.spentMinor === 0;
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
    [budget.month, currency, data.transactions, data.everyCategory, data.aliases],
  );

  return (
    <View className="gap-3">
      {firstExpense ? (
        <View className="items-start gap-2 rounded-card bg-card px-[18px] py-3.5">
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
      <View>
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
                testID={tid('budget', 'by-category', row.categoryId ?? 'none')}
                icon={row.icon}
                color={row.color}
                title={row.name}
                amount={formatMoney(row.spentMinor, currency)}
                onPress={() =>
                  openSpending({ kind: 'category', categoryId: row.categoryId }, budget.month)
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
              openSpending({ kind: 'merchant', name: merchant.name }, budget.month)
            }
            onSeeAll={() =>
              router.push({ pathname: '/budget/merchants', params: { month: budget.month } })
            }
          />
        </View>
      ) : null}
    </View>
  );
}
