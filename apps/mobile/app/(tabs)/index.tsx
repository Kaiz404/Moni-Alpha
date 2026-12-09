import { syncState } from '@legendapp/state';
import { useValue } from '@legendapp/state/react';
import { router, useScrollToTop } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView, View, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AskBox } from '@/components/home/ask-box';
import { BillsStrip } from '@/components/home/bills-strip';
import { useCaptureAlert } from '@/components/capture-sources/use-capture-alert';
import { CaptureAlertCard } from '@/components/home/capture-alert-card';
import { MapTeaser, useMonthPlaces } from '@/components/map/map-teaser';
import { CheckInCard } from '@/components/home/check-in-card';
import { FreshStartCard } from '@/components/home/fresh-start-card';
import { NetWorth } from '@/components/home/net-worth';
import { RecentList } from '@/components/home/recent-list';
import { ReviewBlock } from '@/components/home/review-block';
import {
  SetupTiles,
  type SetupStep,
} from '@/components/home/setup-tiles';
import { CategorySpendCard, type CategorySpendHandle } from '@/components/home/category-spend-card';
import { categoryLook } from '@/components/home/category-look';
import { useFieldBand } from '@/components/home/home-field';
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
import { withAlpha } from '@/lib/theme/glyph-on';
import { SKELETON_DELAY_MS } from '@/components/ui/skeleton';
import { useAuth } from '@/lib/auth/auth-context';
import { useMainCurrency } from '@/lib/finance/main-currency';
import { financeOverview$, pendingProposals$ } from '@/lib/finance/selectors';
import { wallets$ } from '@/lib/store';
import { getRecordValues } from '@/lib/store/helpers';
import { listMerchantAliases } from '@/lib/supabase/merchant-aliases';
import { reorderWallets } from '@/lib/supabase/wallets';
import { tid } from '@/lib/test-ids';
import { useOpenSheet } from '@/lib/sheet/sheet-store';
import { GuideGlow } from '@/components/onboarding/guide-glow';
import { useGuideMoment } from '@/lib/onboarding/guide-moment';
import { useGuide } from '@/lib/onboarding/guide-store';
import {
  amountsBetween,
  categoryLedger,
  compactWalletNames,
  foldSlices,
  merchantName,
  periodDays,
  periodSaid,
  SPEND_PERIODS,
  totalOf,
  userPhotoUrl,
  walletGroups,
  type FinanceTransaction,
  type RowLookups,
  type SpendPeriod,
} from '@repo/core';
import { deviceCalendar } from '@/lib/dates/device-calendar';
import { markFirstScreenDrawn, useSplashGone } from '@/lib/splash';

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

/** The Mint field's flat edge sits 22 under the wallet strip; the sheet's first card 18 under it. */
const EDGE_UNDER_STRIP = 22;
const SHEET_UNDER_EDGE = 18;
const DAY_MS = 86_400_000;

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
  const field = useFieldBand(EDGE_UNDER_STRIP);
  const [heroPeriod, setHeroPeriod] = useState<SpendPeriod>('today');
  const reduceMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const contentTop = usePageContentTop();
  const byCategory = useRef<CategorySpendHandle>(null);
  const appearance = useOpenSheet()?.kind === 'appearance';
  // Appearance covers the lower page, so the field it changes comes into view.
  useEffect(() => {
    if (appearance) scroll.current?.scrollTo({ y: 0, animated: !reduceMotion });
  }, [appearance, reduceMotion]);
  const byCategoryY = useRef(0);
  // The content starts 12 under the header row; the card lands 12 under the status bar.
  const showEveryCategory = () => {
    byCategory.current?.showAll(heroPeriod);
    requestAnimationFrame(() =>
      scroll.current?.scrollTo({
        y: contentTop - 12 + byCategoryY.current - insets.top - 12,
        animated: !reduceMotion,
      }),
    );
  };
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
  // The first wallet sets the main currency, so until then the hero's zeros carry no mark.
  const heroCurrency = firstRun ? '' : currency;
  const loading = userId === null || (firstSync && firstRun);
  // Under the splash's veil the content is there before the veil fades; after it, it fades in (M1).
  const splashGone = useSplashGone();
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
  // The guide walks a new account through these itself, and they wait while its record loads.
  const guideKind = useGuide().kind;
  const guided = guideKind === 'step' || guideKind === 'finishing';
  // A newcomer's first read of the guide can take seconds; the New wallet tile holds its place
  // meanwhile, so the bar arriving doesn't push Home down.
  const newAccount = now.getTime() - Date.parse(user?.created_at ?? '') < DAY_MS;
  const newcomerWaits = guideKind === 'loading' && groups.length === 0 && newAccount;
  // The finish moment keeps Home calm under it, so the blocks coming back never show through the bar.
  const finishing = useGuideMoment()?.kind === 'finished';
  const guideHolds = guideKind !== 'off' || finishing;
  const heldBefore = useRef(guideHolds);
  const comesBack = heldBefore.current && !guideHolds;
  if (guideHolds) heldBefore.current = true;
  // The Bank alerts card waits on Android's answers; the veil holds for them so it never pops in
  // above Recent after Home is shown.
  const captureAlert = useCaptureAlert();
  const alertSettled = guideHolds || captureAlert !== 'checking';
  const [contentLaidOut, setContentLaidOut] = useState(false);
  useEffect(() => {
    if (contentLaidOut && alertSettled) markFirstScreenDrawn();
  }, [contentLaidOut, alertSettled]);
  const showSetup =
    !guideHolds &&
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
      greeting={`${timeAwareGreeting(now)}${name ? `, ${name}` : ''}`}
      onAvatarPress={() => router.push('/profile')}
      trailing={
        <PeriodMenu
          name="period"
          tone="field"
          options={SPEND_PERIODS}
          value={heroPeriod}
          onChange={setHeroPeriod}
        />
      }
      backdrop={field.backdrop}
    >
      {loading ? (
        <PageScroll scrollEnabled={false}>
          {newAccount ? <NewcomerSkeleton onBandLayout={field.onBandLayout} /> : <HomeSkeleton />}
        </PageScroll>
      ) : (
        <Animated.View
          className="flex-1"
          entering={splashGone && !reduceMotion ? FadeIn.duration(250) : undefined}
          onLayout={() => setContentLaidOut(true)}
        >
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
            onScroll={(event) => {
              field.onScroll(event);
              byCategory.current?.clear();
            }}
            onTouchStart={() => byCategory.current?.touched()}
          >
            <View
              className="mt-1"
              onLayout={field.onBandLayout}
            >
              <SpentHero
                parts={hero.parts}
                totalMinor={hero.totalMinor}
                currency={heroCurrency}
                onOther={showEveryCategory}
                period={periodSaid(heroPeriod)}
              />
              <View className="mt-6 gap-2.5">
                <NetWorth
                  amountMinor={netWorthMinor}
                  currency={heroCurrency}
                  firstRun={firstRun && !guideHolds}
                  onPress={() => router.push('/wallets')}
                />
                {groups.length > 0 || guided || newcomerWaits ? (
                  <WalletStrip
                    groups={groups}
                    balances={overview.balancesByWallet}
                    onOpen={(id) =>
                      router.push({ pathname: '/wallet/[id]', params: { id } })
                    }
                    onAdd={() => router.push('/wallet/new')}
                    onReorder={reorderWallets}
                    moving={field.running}
                    guided={guided || newcomerWaits}
                  />
                ) : null}
              </View>
            </View>
            <View style={{ height: EDGE_UNDER_STRIP + SHEET_UNDER_EDGE - 24 }} />
            <SyncBanner screen="home" />
            {showSetup ? <SetupTiles steps={steps} /> : null}
            {guideHolds ? null : <FreshStartCard userId={userId} />}
            <GuideGlow
              screen="home"
              target="home.ask"
              radius={24}
            >
              <AskBox
                onPress={() =>
                  router.push({
                    pathname: '/chat',
                    params: { focus: '1' },
                  })
                }
              />
            </GuideGlow>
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
            {guideHolds || captureAlert === 'checking' ? null : (
              <CaptureAlertCard model={captureAlert} />
            )}
            <View className="h-1" />
            {guideHolds && recent.length === 0 ? null : (
              <RecentList
                transactions={recent}
                lookups={lookups}
                onOpen={openTransaction}
                onSeeAll={() => router.navigate('/activity')}
                onAdd={() => void openCaptureChooser()}
              />
            )}
            {/* While guided, nothing below asks for a tap the guide bar isn't pointing at. */}
            {guideHolds ? null : (
              <CameBack when={comesBack && !reduceMotion}>
                <View
                  onLayout={(event) => {
                    byCategoryY.current = event.nativeEvent.layout.y;
                  }}
                >
                  <CategorySpendCard
                    ref={byCategory}
                    ledger={ledger}
                    categoriesById={overview.categoriesById}
                    currency={currency}
                  />
                </View>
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
              </CameBack>
            )}
          </PageScroll>
        </Animated.View>
      )}
      {field.statusBar}
    </Page>
  );
}

/** Home's lower blocks fading in once the guide's finish moment has left the bar. */
function CameBack({ when, children }: { when: boolean; children: ReactNode }) {
  if (!when) return <>{children}</>;
  return (
    <Animated.View
      entering={FadeIn.delay(180).duration(320)}
      className="gap-3"
    >
      {children}
    </Animated.View>
  );
}

function monthLong(date: Date): string {
  return date.toLocaleDateString('en-GB', { month: 'long' });
}

/** First sync on a new phone only, after 300 ms; shapes follow the real layout. */
function useSkeletonShown(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), SKELETON_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
  return shown;
}

function HomeSkeleton() {
  const shown = useSkeletonShown();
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

/** A first-day account loads into the newcomer's Home: the empty hero, the New wallet tile, Ask. */
function NewcomerSkeleton({ onBandLayout }: { onBandLayout: (event: LayoutChangeEvent) => void }) {
  const shown = useSkeletonShown();
  const tokens = useThemeTokens();
  if (!shown) return null;
  const faint = { backgroundColor: withAlpha(tokens.onField, 0.11) };
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
      className="gap-3 px-5"
    >
      <View
        className="mt-1"
        onLayout={onBandLayout}
      >
        <View className="min-h-[196px] flex-row items-center gap-[18px]">
          <View
            className="h-[148px] w-[148px] rounded-full"
            style={faint}
          />
          <View className="gap-2">
            <View
              className="h-3 w-14 rounded-full"
              style={faint}
            />
            <View
              className="h-12 w-12 rounded-full"
              style={faint}
            />
          </View>
        </View>
        <View className="mt-6 gap-2.5">
          <View className="h-[22px] flex-row items-center justify-between">
            <View
              className="h-3 w-20 rounded-full"
              style={faint}
            />
            <View
              className="h-3 w-12 rounded-full"
              style={faint}
            />
          </View>
          <View
            className="h-[96px] w-[96px] rounded-[22px]"
            style={faint}
          />
        </View>
      </View>
      <View style={{ height: EDGE_UNDER_STRIP + SHEET_UNDER_EDGE - 24 }} />
      <View className="h-12 rounded-full bg-card" />
    </View>
  );
}
