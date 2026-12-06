import { syncState } from '@legendapp/state';
import { useSelector, useValue } from '@legendapp/state/react';
import { router, useFocusEffect, useScrollToTop } from 'expo-router';
import { useCallback, useDeferredValue, useMemo, useRef, useState } from 'react';
import { BackHandler, ScrollView, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { FilterRow } from '@/components/activity/filter-row';
import { PagedTransactions } from '@/components/activity/paged-transactions';
import { ReviewStrip } from '@/components/activity/review-strip';
import { useTabBarClearance } from '@/components/nav/tab-bar';
import { setTabBarTakeover } from '@/components/nav/tab-bar-takeover';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { chooseSplit } from '@/lib/split/open-split';
import { splittable } from '@/lib/split/splittable';
import { SyncBanner } from '@/components/providers/sync-banner';
import { EmptyTile } from '@/components/ui/empty-tile';
import { useTransactionHold } from '@/components/transaction/use-transaction-hold';
import { HoldHint } from '@/components/ui/hold-menu';
import { Page, PageScroll, usePageContentTop } from '@/components/ui/page';
import { SearchField } from '@/components/ui/search-field';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/lib/auth/auth-context';
import { useMainCurrency } from '@/lib/finance/main-currency';
import { usePageNumber } from '@/lib/finance/paged';
import { categoriesForUser$, pendingProposals$, transactions$, walletsForUser$ } from '@/lib/finance/selectors';
import { pickActivityRange } from '@/lib/sheet/pick-date';
import { openSheet } from '@/lib/sheet/sheet-store';
import { transactions$ as transactionTable$ } from '@/lib/store';
import { listMerchantAliases } from '@/lib/supabase/merchant-aliases';
import { tid } from '@/lib/test-ids';
import type { RowLookups } from '@repo/core';
import { compactWalletNames } from '@repo/core';
import {
  ACTIVITY_KIND_LABELS,
  allTimeRange,
  filterActivity,
  withinRange,
  type ActivityKind,
  type ActivityRange,
  merchantName,
  rangeLabel,
  type FinanceTransaction,
  formatMoney,
} from '@repo/core';
import { deviceCalendar } from '@/lib/dates/device-calendar';

export default function ActivityScreen() {
  const scroll = useRef<ScrollView>(null);
  useScrollToTop(scroll);
  const { user } = useAuth();
  const reduceMotion = useReducedMotion();
  const contentTop = usePageContentTop();
  const clearance = useTabBarClearance();
  const userId = user?.id ?? null;
  const currency = useMainCurrency();
  const all = useValue(transactions$({ userId }));
  const wallets = useValue(walletsForUser$(userId));
  const categories = useValue(categoriesForUser$(userId));
  const proposals = useValue(pendingProposals$(userId));
  const aliases = useValue(() =>
    userId ? listMerchantAliases(userId) : [],
  );
  const loaded = useSelector(
    () => syncState(transactionTable$).get().isPersistLoaded,
  );
  const [selected, setSelected] = useState<string[] | null>(null);
  const pickable = (transaction: FinanceTransaction) => splittable(transaction, userId) && !transaction.splitId;
  const hold = useTransactionHold('activity', (transaction) =>
    setSelected(pickable(transaction) ? [transaction.id] : []),
  );
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<ActivityKind>('all');
  const [walletIds, setWalletIds] = useState<readonly string[]>([]);
  const [range, setRange] = useState<ActivityRange | null>(null);
  const searched = useDeferredValue(query);
  const listTop = useRef(0);
  const now = new Date();

  const lookups = useMemo<RowLookups>(
    () => ({
      categoriesById: Object.fromEntries(
        categories.map((category) => [category.id, category]),
      ),
      walletNames: compactWalletNames(wallets),
    }),
    [categories, wallets],
  );
  const named = useMemo(
    () =>
      all.map((transaction) =>
        transaction.merchant
          ? {
              ...transaction,
              merchant: merchantName(transaction.merchant, aliases),
            }
          : transaction,
      ),
    [all, aliases],
  );
  const inCurrency = useMemo(
    () => named.filter((transaction) => transaction.currency === currency),
    [named, currency],
  );
  const mainWallets = wallets.filter((wallet) => wallet.currency === currency);
  const shownWalletIds = useMemo(
    () =>
      walletIds.filter((id) =>
        wallets.some((wallet) => wallet.id === id && wallet.currency === currency),
      ),
    [walletIds, wallets, currency],
  );
  const walletLabel =
    shownWalletIds.length === 0
      ? 'All wallets'
      : shownWalletIds.length === 1
        ? lookups.walletNames[shownWalletIds[0]]
        : `${shownWalletIds.length} wallets`;
  const matching = useMemo(
    () =>
      filterActivity(named, {
        query: searched,
        walletIds: shownWalletIds,
        mainCurrency: currency,
        kind,
        categoryNames: Object.fromEntries(
          categories.map((category) => [category.id, category.name]),
        ),
      }),
    [named, searched, shownWalletIds, currency, kind, categories],
  );
  const listed = useMemo(() => withinRange(matching, range, deviceCalendar), [matching, range]);
  const [page, setPage] = usePageNumber(
    JSON.stringify([searched, shownWalletIds, kind, range, currency]),
  );
  const reviewTotal = proposals
    .filter((proposal) => proposal.currency === currency)
    .reduce((sum, proposal) => sum + Number(proposal.amountMinor ?? 0), 0);

  const pickKind = async () => {
    const picked = await openSheet({ kind: 'activityKind', selected: kind });
    if (picked) setKind(picked);
  };

  const pickWallet = async () => {
    const picked = await openSheet({
      kind: 'wallets',
      title: 'Show wallets',
      wallets: mainWallets.map((wallet) => ({
        id: wallet.id,
        name: wallet.name,
        currency: wallet.currency,
        type: wallet.type,
        icon: wallet.icon,
        color: wallet.color,
        cardStyleId: wallet.cardStyleId,
      })),
      selectedIds: shownWalletIds,
    });
    if (picked) setWalletIds(picked.walletIds);
  };

  const toggle = (transaction: FinanceTransaction) =>
    setSelected((now) =>
      now === null
        ? now
        : now.includes(transaction.id)
          ? now.filter((id) => id !== transaction.id)
          : [...now, transaction.id],
    );

  const open = (transaction: FinanceTransaction) =>
    selected
      ? toggle(transaction)
      : transaction.debtActivityId
      ? router.navigate('/debts')
      : router.push({
          pathname: '/transaction/[id]',
          params: { id: transaction.id },
        });

  const pickRange = async () => {
    const picked = await pickActivityRange(range, allTimeRange(inCurrency, new Date(), deviceCalendar));
    if (picked) setRange(picked.range);
  };

  const selectedTotal = useMemo(
    () =>
      (selected ?? []).reduce(
        (sum, id) => sum + Number(all.find((transaction) => transaction.id === id)?.amountMinor ?? 0),
        0,
      ),
    [selected, all],
  );
  const canSelect = loaded && inCurrency.some(pickable);

  useFocusEffect(
    useCallback(() => {
      if (!selected) return;
      const split = async () => {
        if (await chooseSplit(selected, selectedTotal, currency)) setSelected(null);
      };
      setTabBarTakeover(
        <SelectionBar
          count={selected.length}
          total={formatMoney(selectedTotal, currency)}
          onSplit={() => void split()}
        />,
      );
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        setSelected(null);
        return true;
      });
      return () => {
        back.remove();
        setTabBarTakeover(null);
      };
    }, [selected, selectedTotal, currency]),
  );

  const turnPage = (next: number) => {
    setPage(next);
    scroll.current?.scrollTo({ y: contentTop + listTop.current, animated: !reduceMotion });
  };

  return (
    <Page
      headerScrolls
      screen="activity"
      kind="tabRoot"
      title={selected ? (selected.length ? `${selected.length} selected` : 'Select') : 'Activity'}
      trailing={
        selected ? (
          <HeaderCapsule
            testID={tid('activity', 'select', 'cancel')}
            label="Cancel"
            onPress={() => setSelected(null)}
          />
        ) : proposals.length || canSelect ? (
          <>
            {proposals.length ? (
              <ReviewStrip
                count={proposals.length}
                amount={
                  reviewTotal > 0 ? formatMoney(reviewTotal, currency) : null
                }
                onPress={() =>
                  router.push({
                    pathname: '/review',
                    params: { id: proposals[0].id },
                  })
                }
              />
            ) : null}
            {canSelect ? (
              <HeaderCapsule
                testID={tid('activity', 'select')}
                label="Select"
                onPress={() => setSelected([])}
              />
            ) : null}
          </>
        ) : null
      }
    >
      <PageScroll
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-3 px-screen"
        contentContainerStyle={{ paddingBottom: clearance }}
      >
        {loaded && inCurrency.length > 0 ? (
          <SearchField
            compact
            testID={tid('activity', 'search')}
            accessibilityLabel="Search transactions"
            placeholder="Search merchant, note or amount"
            value={query}
            onChangeText={setQuery}
          />
        ) : null}
        <SyncBanner screen="activity" />
        {!loaded ? (
          <Skeleton rows={4} />
        ) : inCurrency.length === 0 ? (
          <EmptyTile
            mood="neutral"
            title="No spending yet"
            body="Add your first spend with +, or link an app on a wallet so Moni catches them for you."
            action={{
              testID: tid('activity', 'empty', 'link'),
              label: 'Link an app',
              icon: 'wallet-outline',
              onPress: () => router.push('/wallets'),
            }}
          />
        ) : (
          <>
            <FilterRow
              rangeLabel={range ? rangeLabel(range, now, deviceCalendar) : 'All time'}
              rangeActive={range !== null}
              onRange={() => void pickRange()}
              onClearRange={() => setRange(null)}
              kindLabel={ACTIVITY_KIND_LABELS[kind]}
              kindActive={kind !== 'all'}
              onKind={() => void pickKind()}
              walletLabel={walletLabel}
              walletActive={shownWalletIds.length > 0}
              onWallet={() => void pickWallet()}
            />
            <View
              className="gap-3.5"
              onLayout={(event) => {
                listTop.current = event.nativeEvent.layout.y;
              }}
            >
              <HoldHint screen="activity" />
              {listed.length === 0 ? (
                <EmptyTile
                  mood="thinking"
                  title={
                    searched.trim()
                      ? `No matches for "${searched.trim()}"`
                      : range
                        ? 'Nothing like that in these dates'
                        : 'Nothing matches'
                  }
                  body={
                    searched.trim()
                      ? 'Try a merchant, a category or an amount like 18.90.'
                      : 'Try another filter or other dates.'
                  }
                  action={
                    searched.trim()
                      ? {
                          testID: tid('activity', 'clear-search'),
                          label: 'Clear search',
                          onPress: () => setQuery(''),
                        }
                      : undefined
                  }
                />
              ) : (
                <PagedTransactions
                  screen="activity"
                  transactions={listed}
                  lookups={lookups}
                  currency={currency}
                  now={now}
                  page={page}
                  onPage={turnPage}
                  onOpen={open}
                  holdFor={selected ? undefined : hold.holdFor}
                  selectedFor={selected ? (transaction) => (pickable(transaction) ? selected.includes(transaction.id) : null) : undefined}
                />
              )}
            </View>
          </>
        )}
      </PageScroll>

      {hold.menu}
    </Page>
  );
}

function HeaderCapsule({ testID, label, onPress }: { testID: ReturnType<typeof tid>; label: string; onPress: () => void }) {
  return (
    <Press
      testID={testID}
      accessibilityLabel={label}
      onPress={onPress}
      radius={{ rest: 22, pressed: 16 }}
      pressedClassName="bg-hairline"
      className="h-11 items-center justify-center bg-card px-[18px]"
    >
      <Text className="text-[15px] leading-[21px] font-display-semibold text-foreground">{label}</Text>
    </Press>
  );
}

/** C1: the Ink bar while selecting, the count and total, then Split. */
function SelectionBar({ count, total, onSplit }: { count: number; total: string; onSplit: () => void }) {
  return (
    <View className="flex-1 flex-row items-center gap-3 pl-6 pr-2">
      <View
        accessible
        className="min-w-0 flex-1"
      >
        <Text className="text-[13px] leading-[18px] text-on-tab-bar/70">{`${count} selected`}</Text>
        <Text
          className="text-[17px] leading-[22px] font-display-bold text-on-tab-bar"
          style={{ fontVariant: ['tabular-nums'] }}
          numberOfLines={1}
        >
          {total}
        </Text>
      </View>
      <Press
        testID={tid('activity', 'select', 'split')}
        accessibilityLabel="Split"
        accessibilityState={{ disabled: count === 0 }}
        disabled={count === 0}
        onPress={onSplit}
        radius={{ rest: 24, pressed: 16 }}
        className={`h-12 items-center justify-center bg-lemon px-7 ${count === 0 ? 'opacity-40' : ''}`}
      >
        <Text className="text-[16px] leading-[21px] font-display-bold text-on-category">Split</Text>
      </Press>
    </View>
  );
}
