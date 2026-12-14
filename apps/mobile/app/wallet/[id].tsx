import { useValue } from '@legendapp/state/react';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';
import {
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { PagedTransactions } from '@/components/activity/paged-transactions';
import { useNow } from '@/components/budget/use-budget';
import { useTransactionHold } from '@/components/transaction/use-transaction-hold';
import { EmptyTile, NotFound } from '@/components/ui/empty-tile';
import {
  Page,
  PageScroll,
  usePageContentTop,
} from '@/components/ui/page';
import { Text } from '@/components/ui/text';
import { useFieldBand } from '@/components/home/home-field';
import { WalletBand } from '@/components/wallets/wallet-band';
import { WalletBalanceChart } from '@/components/wallets/wallet-balance-chart';
import { WalletHero } from '@/components/wallets/wallet-hero';
import {
  GuideWalletAlerts,
  GuideWalletBar,
} from '@/components/onboarding/guide-wallet-alerts';
import { useGuideBar } from '@/components/onboarding/use-guide';
import { GUIDE_BAR_SPACE } from '@/lib/onboarding/guide-bar';
import { useGuide } from '@/lib/onboarding/guide-store';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { HeaderMenu } from '@/components/ui/header-menu';
import { ReviewStrip } from '@/components/wallets/wallet-sections';
import { useUserId } from '@/lib/auth/use-user-id';
import { useMainCurrency } from '@/lib/finance/main-currency';
import { walletInk, walletTint } from '@repo/core';
import { usePageNumber } from '@/lib/finance/paged';
import {
  categoriesForUser$,
  pendingProposals$,
  transactions$,
  walletBalanceMinor$,
  walletById$,
  walletsForUser$,
} from '@/lib/finance/selectors';
import { confirmDeleteWallet } from '@/lib/wallets/delete-wallet';
import { useWalletAlertLink } from '@/lib/wallets/wallet-link';
import { useMerchantAliases } from '@/hooks/use-user-lists';
import {
  withMerchantNames,
  rowLookups,
} from '@/lib/finance/named-rows';
import { tid } from '@/lib/test-ids';

/** The band's flat edge under the hero, and the month card under the edge. */
const EDGE_UNDER_HERO = 22;
const CARD_UNDER_EDGE = 18;

const WALLET_MENU = [
  { action: 'edit', label: 'Edit wallet', icon: 'cog-outline' },
  {
    action: 'delete',
    label: 'Delete wallet',
    icon: 'trash-can-outline',
    destructive: true,
  },
] as const;

/**
 * SX8-11 and SX8-12 at `/wallet/<id>`, for looking: the wallet's own colour as a band behind the
 * header and the balance, the month chart, and the wallet's transactions a page at a time. Its settings live on Edit wallet. `?edit=balance` opens it with
 * the balance sheet up: the Home check-in's Fix it uses it. While the guide is on alerts the page
 * holds only the wallet and Alerts from (OB5-11), so the step is the one thing on it.
 */
export default function WalletScreen() {
  const params = useLocalSearchParams<{
    id?: string;
    edit?: string;
  }>();
  const id = params.id ?? '';
  const userId = useUserId();
  const wallet = useValue(walletById$(id));
  const balanceMinor = useValue(walletBalanceMinor$(id));
  const link = useWalletAlertLink(id);
  // Once the page is the guide's, it stays focused while the guide runs on, so it never swaps to the
  // full page under the battery sheet that follows alerts.
  const guidedNow = useGuideBar('wallet') !== null;
  const guideKind = useGuide().kind;
  const wasGuided = useRef(false);
  if (guidedNow) wasGuided.current = true;
  const guided =
    guidedNow ||
    (wasGuided.current &&
      (guideKind === 'step' || guideKind === 'finishing'));
  const transactions = useValue(
    transactions$({ userId, walletId: id }),
  );
  const proposals = useValue(pendingProposals$(userId));
  const wallets = useValue(walletsForUser$(userId));
  const categories = useValue(categoriesForUser$(userId));
  const aliases = useMerchantAliases(userId);
  const now = useNow();
  const mainCurrency = useMainCurrency();
  const scroll = useRef<ScrollViewInstance>(null);
  const listY = useRef(0);
  const reduceMotion = useReducedMotion();
  const contentTop = usePageContentTop();
  const hold = useTransactionHold('wallet');
  const tokens = useThemeTokens();
  const tint = walletTint(
    wallet?.cardStyleId ?? null,
    wallet?.type ?? 'other',
  );
  const color = tokens[tint];
  const band = useFieldBand(
    EDGE_UNDER_HERO,
    (edge, focused) => (
      <WalletBand
        edge={edge}
        color={color}
        finish={wallet?.finish}
        running={focused}
      />
    ),
    'dark',
  );
  const [page, setPage] = usePageNumber(id);
  const turnPage = (next: number) => {
    setPage(next);
    scroll.current?.scrollTo({
      y: contentTop + listY.current,
      animated: !reduceMotion,
    });
  };
  const named = useMemo(
    () => withMerchantNames(transactions, aliases),
    [transactions, aliases],
  );

  const lookups = useMemo(
    () => rowLookups(categories, wallets),
    [categories, wallets],
  );
  const waiting = useMemo(
    () =>
      proposals.filter(
        (proposal) =>
          proposal.walletId === id &&
          proposal.currency === wallet?.currency,
      ),
    [id, proposals, wallet?.currency],
  );

  // The page closes itself once its wallet is deleted, here, from Edit wallet, or on another phone.
  const seen = useRef(false);
  useEffect(() => {
    if (wallet) seen.current = true;
    else if (seen.current && router.canGoBack()) router.back();
  }, [wallet]);

  if (!wallet) {
    return (
      <Page
        screen="wallet"
        kind="pushed"
        title="Wallet"
      >
        <NotFound
          icon="wallet"
          title="This wallet isn't here any more"
          body="It may have been deleted on another phone."
        />
      </Page>
    );
  }

  const ownRows = transactions.filter(
    (transaction) => transaction.walletId === wallet.id,
  ).length;

  return (
    <Page
      headerScrolls
      screen="wallet"
      kind="pushed"
      title="Wallet"
      onBand={walletInk(tint)}
      backdrop={band.backdrop}
      trailing={
        guided ? undefined : (
          <HeaderMenu
            screen="wallet"
            accessibilityLabel={`More actions for ${wallet.name}`}
            filled
            items={WALLET_MENU}
            onAction={(action) =>
              action === 'edit'
                ? router.push({
                    pathname: '/wallet/edit',
                    params: { id: wallet.id },
                  })
                : void confirmDeleteWallet(wallet, ownRows)
            }
          />
        )
      }
    >
      <PageScroll
        ref={scroll}
        className="flex-1"
        contentContainerClassName="gap-3.5 px-5 pb-10"
        contentContainerStyle={
          guided ? { paddingBottom: GUIDE_BAR_SPACE + 40 } : undefined
        }
        showsVerticalScrollIndicator={false}
        onScroll={band.onScroll}
        scrollEventThrottle={16}
      >
        <View
          onLayout={band.onBandLayout}
          style={{
            marginBottom: EDGE_UNDER_HERO + CARD_UNDER_EDGE - 14,
          }}
        >
          <WalletHero
            key={wallet.id}
            wallet={wallet}
            balanceMinor={balanceMinor}
            link={link}
            openBalance={params.edit === 'balance'}
            saysApp={!guided}
          />
        </View>
        <GuideWalletAlerts
          wallet={wallet}
          link={link}
          held={guided}
        />
        {guided ? null : (
          <>
            {wallet.currency === mainCurrency ? (
              <WalletBalanceChart
                color={color}
                wallet={wallet}
                balanceMinor={Number(balanceMinor)}
                transactions={transactions}
                now={now}
              />
            ) : null}
            <ReviewStrip
              proposals={waiting}
              walletId={wallet.id}
              currency={wallet.currency}
            />
            <View
              className="gap-2 pt-2"
              onLayout={(event) => {
                listY.current = event.nativeEvent.layout.y;
              }}
            >
              <Text
                variant="sectionTitle"
                className="text-foreground"
                accessibilityRole="header"
              >
                Transactions
              </Text>
              {named.length === 0 ? (
                <EmptyTile
                  tone="quiet"
                  icon="receipt-text-outline"
                  title="Nothing in this wallet yet"
                  action={{
                    testID: tid('wallet', 'empty', 'add'),
                    label: 'Add spending',
                    icon: 'plus',
                    onPress: () =>
                      router.push({
                        pathname: '/transaction/new',
                        params: { walletId: wallet.id },
                      }),
                  }}
                />
              ) : (
                <>
                  <PagedTransactions
                    screen="wallet"
                    transactions={named}
                    lookups={lookups}
                    currency={wallet.currency}
                    now={now}
                    page={page}
                    onPage={turnPage}
                    onOpen={(transaction) =>
                      router.push({
                        pathname: '/transaction/[id]',
                        params: { id: transaction.id },
                      })
                    }
                    holdFor={hold.holdFor}
                  />
                </>
              )}
            </View>
          </>
        )}
      </PageScroll>
      {hold.menu}
      <GuideWalletBar walletName={wallet.name} />
      {band.statusBar}
    </Page>
  );
}
