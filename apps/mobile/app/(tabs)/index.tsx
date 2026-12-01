import { syncState } from '@legendapp/state';
import { useValue } from '@legendapp/state/react';
import { router, useFocusEffect, useScrollToTop } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { AskBox } from '@/components/home/ask-box';
import { BillsStrip } from '@/components/home/bills-strip';
import { CaptureAlertCard } from '@/components/home/capture-alert-card';
import { MapTeaser, useMonthPlaces } from '@/components/map/map-teaser';
import { CheckInCard } from '@/components/home/check-in-card';
import { NetWorth } from '@/components/home/net-worth';
import { RecentList } from '@/components/home/recent-list';
import { ReviewBlock } from '@/components/home/review-block';
import {
  SetupTiles,
  type SetupStep,
} from '@/components/home/setup-tiles';
import { CategorySpendCard } from '@/components/home/category-spend-card';
import { categoryLook } from '@/components/home/category-look';
import { MintField } from '@/components/home/mint-field';
import { PeriodMenu } from '@/components/home/period-menu';
import { SpentHero } from '@/components/home/spent-hero';
import { WalletStrip } from '@/components/home/wallet-strip';
import {
  useBudgetData,
  useBudgetMonth,
} from '@/components/budget/use-budget';
import { openCaptureChooser } from '@/components/nav/capture-chooser';
import { useTabBarClearance } from '@/components/nav/tab-bar';
import { SyncBanner } from '@/components/providers/sync-banner';
import { EmptyTile } from '@/components/ui/empty-tile';
import { Page, PageScroll, usePageContentTop } from '@/components/ui/page';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { SKELETON_DELAY_MS } from '@/components/ui/skeleton';
import { useAuth } from '@/lib/auth/auth-context';
import { useMainCurrency } from '@/lib/finance/main-currency';
import { financeOverview$, pendingProposals$ } from '@/lib/finance/selectors';
import { wallets$ } from '@/lib/store';
import { getRecordValues } from '@/lib/store/helpers';
import { listMerchantAliases } from '@/lib/supabase/merchant-aliases';
import { reorderWallets } from '@/lib/supabase/wallets';
import { tid } from '@/lib/test-ids';
import {
  amountsBetween,
  categoryLedger,
  compactWalletNames,
  foldSlices,
  HERO_PERIODS,
  merchantName,
  periodDays,
  totalOf,
  userPhotoUrl,
  walletGroups,
  type FinanceTransaction,
  type HeroPeriod,
  type RowLookups,
} from '@repo/core';
import { deviceCalendar } from '@/lib/dates/device-calendar';

function timeAwareGreeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return 'Morning';
  if (hour < 18) return 'Afternoon';
  return 'Evening';
}

/** "Wednesday, 14 Oct", as the Home header draws it. */
function headerDate(date: Date): string {
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-GB', options).format(date);
  return `${part({ weekday: 'long' })}, ${part({ day: 'numeric' })} ${part({ month: 'short' })}`;
}

/** How the hero's accessibility label names each period: "RM46.70 spent today". */
const HERO_SAID: Record<HeroPeriod, string> = {
  today: 'today',
  '7d': 'in the last 7 days',
  month: 'this month',
  '90d': 'in the last 13 weeks',
  '1y': 'in the last 12 months',
  all: 'in all',
};

/** The Mint field's flat edge sits 22 under the wallet strip; the sheet's first card 18 under it. */
const EDGE_UNDER_STRIP = 22;
const SHEET_UNDER_EDGE = 18;

function firstName(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? (trimmed.split(/\s+/)[0] ?? null) : null;
}

function openTransaction(transaction: FinanceTransaction) {
  if (transaction.debtActivityId) router.navigate('/debts');
  else
    router.push({
      pathname: '/transaction/[id]',
      params: { id: transaction.id },
    });
}

export default function HomeScreen() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const clearance = useTabBarClearance();
  const scroll = useRef<ScrollView>(null);
  useScrollToTop(scroll);
  const currency = useMainCurrency();
  const now = new Date();

  const overview = useValue(financeOverview$(userId));
  const budgetData = useBudgetData();
  // The Budget tab's own month model, so Home's "left" always matches it (D1).
  const month = useBudgetMonth(budgetData, deviceCalendar.monthKey(budgetData.now));
  const places = useMonthPlaces(budgetData.transactions, month.month, month.daysInMonth, currency);
  const proposals = useValue(pendingProposals$(userId));
  const aliases = useValue(() =>
    userId ? listMerchantAliases(userId) : [],
  );
  const alertsLinked = useValue(() =>
    getRecordValues<{
      deleted?: boolean;
      notification_package: string | null;
    }>(wallets$).some(
      (wallet) => !wallet.deleted && wallet.notification_package,
    ),
  );
  const firstSync = useValue(
    () => !syncState(wallets$).isLoaded.get(),
  );
  const [refreshing, setRefreshing] = useState(false);
  const tokens = useThemeTokens();
  const contentTop = usePageContentTop();
  const [fieldBottom, setFieldBottom] = useState(0);
  const [heroPeriod, setHeroPeriod] = useState<HeroPeriod>('today');
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const insets = useSafeAreaInsets();
  const [underField, setUnderField] = useState(true);
  const categoryIds = useMemo(() => Object.keys(overview.categoriesById), [overview.categoriesById]);
  const ledger = useMemo(
    () =>
      categoryLedger({
        now: budgetData.now,
        transactions: budgetData.transactions,
        currency,
        calendar: deviceCalendar,
        categoryIds,
      }),
    [budgetData.now, budgetData.transactions, currency, categoryIds],
  );
  const hero = useMemo(() => {
    const { start, end } = periodDays(ledger, heroPeriod);
    const amounts = amountsBetween(ledger, start, end);
    return {
      totalMinor: totalOf(amounts),
      parts: foldSlices(amounts, 4).map((slice) => ({
        ...categoryLook(slice, overview.categoriesById, tokens),
        amountMinor: slice.amountMinor,
      })),
    };
  }, [ledger, heroPeriod, overview.categoriesById, tokens]);
  // The field's flat edge, in the scroll's coordinates: the content starts 12 under the header row.
  const edge = contentTop - 12 + fieldBottom + EDGE_UNDER_STRIP;

  const name =
    firstName(user?.user_metadata?.display_name) ??
    firstName(user?.user_metadata?.full_name) ??
    firstName(user?.email?.split('@')[0]);
  const initial = (name ?? user?.email ?? '?')
    .charAt(0)
    .toUpperCase();
  const groups = useMemo(
    () => walletGroups(overview.wallets, overview.balancesByWallet, currency),
    [overview.wallets, overview.balancesByWallet, currency],
  );
  const netWorthMinor = groups.find((group) => group.main)?.totalMinor ?? 0;
  const firstRun =
    overview.wallets.length === 0 &&
    overview.transactions.length === 0;
  const recent = useMemo(
    () =>
      overview.transactions
        .filter((transaction) => transaction.currency === currency)
        .slice(0, 3)
        .map((transaction) => ({
          ...transaction,
          merchant: merchantName(transaction.merchant, aliases),
        })),
    [overview.transactions, currency, aliases],
  );
  const lookups = useMemo<RowLookups>(
    () => ({
      categoriesById: overview.categoriesById,
      walletNames: compactWalletNames(overview.wallets),
    }),
    [overview.categoriesById, overview.wallets],
  );
  const steps: SetupStep[] = [
    {
      key: 'wallet',
      title: 'Add a wallet',
      body: 'Bank, cash, e-wallet or card',
      done: overview.wallets.length > 0,
      onPress: () => router.push('/wallet/new'),
    },
    {
      key: 'budget',
      title: `Set ${monthLong(now)}'s budget`,
      body: 'See what is left as you spend',
      done: month.budgetMinor !== null,
      onPress: () => router.push('/budget/edit'),
    },
    {
      key: 'alerts',
      title: 'Let Moni read bank alerts',
      body: 'Optional. Spending lands here by itself',
      done: alertsLinked,
      onPress: () => router.push('/capture-sources'),
    },
  ];
  const showSetup =
    overview.transactions.length === 0 &&
    steps.some((step) => !step.done);

  const refresh = async () => {
    setRefreshing(true);
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
    setRefreshing(false);
  };

  return (
    <Page
      headerScrolls
      screen="home"
      kind="home"
      initial={initial}
      photoUrl={userPhotoUrl(user)}
      date={headerDate(now)}
      greeting={
        firstRun
          ? `Welcome to Moni${name ? `, ${name}` : ''}`
          : `${timeAwareGreeting(now)}${name ? `, ${name}` : ''}`
      }
      onAvatarPress={() => router.push('/profile')}
      trailing={
        <PeriodMenu
          name="period"
          tone="field"
          options={HERO_PERIODS}
          value={heroPeriod}
          onChange={setHeroPeriod}
        />
      }
      backdrop={<MintField edge={fieldBottom ? edge : contentTop + 440} />}
    >
      {firstSync && firstRun ? (
        <PageScroll scrollEnabled={false}>
          <HomeSkeleton />
        </PageScroll>
      ) : (
        <PageScroll
          ref={scroll}
          className="flex-1"
          contentContainerClassName="gap-3 px-5"
          contentContainerStyle={{ paddingBottom: clearance }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
            />
          }
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={32}
          onScroll={(event) => setUnderField(event.nativeEvent.contentOffset.y < edge - insets.top)}
        >
          <View
            className="mt-1"
            onLayout={(event) => {
              const { y, height } = event.nativeEvent.layout;
              setFieldBottom(y + height);
            }}
          >
            <SpentHero
              parts={hero.parts}
              totalMinor={hero.totalMinor}
              currency={currency}
              period={HERO_SAID[heroPeriod]}
            />
            <View className="mt-6 gap-2.5">
              <NetWorth
                amountMinor={netWorthMinor}
                currency={currency}
                firstRun={firstRun}
                onPress={() => router.push('/wallets')}
              />
              {groups.length > 0 ? (
                <WalletStrip
                  groups={groups}
                  balances={overview.balancesByWallet}
                  onOpen={(id) =>
                    router.push({ pathname: '/wallet/[id]', params: { id } })
                  }
                  onAdd={() => router.push('/wallet/new')}
                  onReorder={reorderWallets}
                />
              ) : null}
            </View>
          </View>
          <View style={{ height: EDGE_UNDER_STRIP + SHEET_UNDER_EDGE - 24 }} />
          <SyncBanner screen="home" />
          {showSetup ? <SetupTiles steps={steps} /> : null}
          <AskBox
            onPress={() =>
              router.push({
                pathname: '/chat',
                params: { focus: '1' },
              })
            }
          />
          <ReviewBlock
            proposals={proposals}
            currency={currency}
            onPress={() =>
              router.push({
                pathname: '/review',
                params: { id: proposals[0]!.id },
              })
            }
          />
          <CaptureAlertCard />
          <View className="h-1" />
          <RecentList
            transactions={recent}
            lookups={lookups}
            onOpen={openTransaction}
            onSeeAll={() => router.navigate('/activity')}
            onAdd={() => void openCaptureChooser()}
          />
          <CategorySpendCard
            ledger={ledger}
            categoriesById={overview.categoriesById}
            currency={currency}
          />
          {overview.transactions.length > 0 ? (
            <MapTeaser
              places={places}
              currency={currency}
              onOpen={() => router.push('/map')}
            />
          ) : null}
          {firstRun ? (
            <EmptyTile
              tone="quiet"
              icon="calendar-clock"
              title="No bills yet"
              body="Each bill shows here a few days before it's due."
              action={{
                testID: tid('home', 'bills', 'add'),
                label: 'Add a bill',
                icon: 'plus',
                onPress: () => router.push('/bill/new'),
              }}
            />
          ) : (
            <BillsStrip
              month={month}
              currency={currency}
              now={now}
              onPress={() =>
                router.push({
                  pathname: '/bill/[seriesKey]',
                  params: { seriesKey: month.billsDue[0]!.seriesKey },
                })
              }
            />
          )}
          <CheckInCard currency={currency} />
        </PageScroll>
      )}
      {focused && underField ? <StatusBar style="light" /> : null}
    </Page>
  );
}

function monthLong(date: Date): string {
  return date.toLocaleDateString('en-GB', { month: 'long' });
}

/** First sync on a new phone only, after 300 ms; shapes follow the real layout. */
function HomeSkeleton() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), SKELETON_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!shown) return null;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
      className="gap-3 px-5"
    >
      <View className="h-3 w-24 rounded-full bg-sand-light" />
      <View className="h-12 w-56 rounded-full bg-sand-light" />
      <View className="h-[270px] rounded-card bg-card p-[18px]">
        <View className="h-3 w-32 rounded-full bg-sand-light" />
        <View className="mt-4 flex-1 rounded-tile bg-sand-light" />
      </View>
      <View className="h-12 rounded-full bg-card" />
      <View className="h-[200px] rounded-card bg-card" />
    </View>
  );
}
