import { Fragment, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedRef, useScrollOffset, type SharedValue } from 'react-native-reanimated';
import { walletFinishes } from '@repo/design';

import { GuideGlow } from '@/components/onboarding/guide-glow';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { blockId, Bone } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { ReorderItem, useReorder, type EdgeScroll } from '@/components/wallets/reorder';
import { WALLET_CARD_HEIGHT, WALLET_CARD_WIDTH, WalletCard } from '@/components/wallets/wallet-card';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';
import { withAlpha } from '@/lib/theme/glyph-on';
import { useMotionClock } from '@/lib/theme/motion-clock';
import { formatMoney, moveWallet, type WalletGroup } from '@repo/core';
import type { MinorAmount } from '@repo/types';

const GAP = 10;
const STEP = WALLET_CARD_WIDTH + GAP;
const PAD = 20;
/** The divider's 1.5 line with 2 either side, between two gaps. */
const DIVIDER_SPAN = GAP + 2 + 1.5 + 2 + GAP;
const TILE = 96;
/**
 * Room above and below the cards for the guide's ring, which a horizontal scroll would clip. Only
 * while guided: the room overlaps Net worth's touch area above.
 */
const GLOW_ROOM = 16;
const STRIP_FRAME = '-mx-5';
const STRIP_BLOCK = blockId('wallet-strip');

type Props = {
  groups: readonly WalletGroup[];
  balances: Readonly<Record<string, MinorAmount>>;
  onOpen: (walletId: string) => void;
  onAdd: () => void;
  onReorder: (order: string[]) => void;
  /** Home has focus and the strip is in view, so moving finishes run. */
  moving?: boolean;
  /** Onboarding's guide may ring a card, so the strip leaves room for it. */
  guided?: boolean;
};

/** Where each currency's cards start and end in the strip's content, and the New wallet tile after them. */
function stripLayout(groups: readonly WalletGroup[]) {
  let x = PAD;
  const spans = groups.map((group) => {
    const start = x;
    const end = start + group.wallets.length * STEP - GAP;
    x = end + DIVIDER_SPAN;
    return { start, end };
  });
  const tile = x - DIVIDER_SPAN + GAP;
  const snaps = [
    ...spans.flatMap((span, i) => groups[i]!.wallets.map((_, card) => span.start + card * STEP - PAD)),
    tile - PAD,
  ];
  return { spans, contentWidth: tile + TILE + PAD, snaps };
}

/**
 * V2H-Home's wallet strip under net worth: the main currency's cards, then each other currency's behind a
 * divider, then New wallet. Hold a card to lift it and drag it within its currency (XW-WalletCards-Reorder).
 */
export function WalletStrip({ groups, balances, onOpen, onAdd, onReorder, moving = false, guided = false }: Props) {
  const tokens = useThemeTokens();
  const ref = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollOffset(ref);
  const { spans, contentWidth, snaps } = stripLayout(groups);
  const wallets = groups.flatMap((group) => group.wallets);
  const clock = useMotionClock(moving && wallets.some((wallet) => walletFinishes[wallet.finish].moving));
  return (
    <Animated.ScrollView
      ref={ref}
      horizontal
      accessibilityLabel="Wallets"
      nativeID={STRIP_BLOCK}
      className={STRIP_FRAME}
      style={guided ? { marginVertical: -GLOW_ROOM } : undefined}
      contentContainerStyle={{ paddingHorizontal: PAD, paddingVertical: guided ? GLOW_ROOM : 0, gap: GAP, alignItems: 'center' }}
      showsHorizontalScrollIndicator={false}
      snapToOffsets={snaps}
      decelerationRate="fast"
    >
      {groups.map((group, i) => (
        <Fragment key={group.currency}>
          {i > 0 ? (
            <View
              className="mx-0.5 h-[76px] w-[1.5px] rounded-full"
              style={{ backgroundColor: withAlpha(tokens.onField, 0.24) }}
            />
          ) : null}
          <StripGroup
            group={group}
            lead={i === 0}
            balances={balances}
            onOpen={onOpen}
            clock={clock}
            onMove={(ids) => onReorder(groups.flatMap((other) => (other === group ? ids : other.wallets.map((wallet) => wallet.id))))}
            edge={{ ref, offset, start: spans[i]!.start, end: spans[i]!.end, contentWidth, pad: PAD }}
          />
        </Fragment>
      ))}
      <GuideGlow
        screen="home"
        target="home.new-wallet"
        radius={22}
      >
        <NewWalletTile onPress={onAdd} />
      </GuideGlow>
    </Animated.ScrollView>
  );
}

/** The strip before the wallets load: blocks where the cards land, or where a newcomer's New wallet tile does. */
export function WalletStripBlank({ newcomer }: { newcomer: boolean }) {
  return (
    <View
      nativeID={STRIP_BLOCK}
      className={`${STRIP_FRAME} flex-row`}
      style={{ paddingHorizontal: PAD, gap: GAP }}
    >
      {newcomer ? (
        <Bone
          tone="field"
          className="rounded-[22px]"
          style={{ width: TILE, height: TILE }}
        />
      ) : (
        [0, 1, 2].map((card) => (
          <Bone
            key={card}
            tone="field"
            className="rounded-[22px]"
            style={{ width: WALLET_CARD_WIDTH, height: WALLET_CARD_HEIGHT }}
          />
        ))
      )}
    </View>
  );
}

function StripGroup({
  group,
  lead,
  balances,
  onOpen,
  clock,
  onMove,
  edge,
}: {
  group: WalletGroup;
  /** The strip's first group, whose first card the guide points at. */
  lead: boolean;
  clock: SharedValue<number>;
  balances: Props['balances'];
  onOpen: (walletId: string) => void;
  onMove: (ids: string[]) => void;
  edge: EdgeScroll;
}) {
  const ids = group.wallets.map((wallet) => wallet.id);
  const reorder = useReorder({
    ids,
    step: STEP,
    axis: 'x',
    start: 'hold',
    liftScale: 1.05,
    dim: true,
    gestureId: (id) => tid('home', 'wallets', id, 'hold'),
    onMove,
    edge,
  });
  return (
    <View style={{ width: ids.length * STEP - GAP, height: WALLET_CARD_HEIGHT }}>
      {group.wallets.map((wallet, index) => (
        <ReorderItem
          key={wallet.id}
          reorder={reorder}
          id={wallet.id}
          index={index}
        >
          <LeadGlow on={lead && index === 0}>
            <WalletCard
              testID={tid('home', 'wallets', 'card', wallet.id)}
              wallet={wallet}
              balance={formatMoney(balances[wallet.id] ?? 0, wallet.currency)}
              onPress={() => onOpen(wallet.id)}
              clock={clock}
              accessibilityActions={[
                { name: 'decrement', label: 'Move left' },
                { name: 'increment', label: 'Move right' },
              ]}
              onAccessibilityAction={(event) =>
                onMove(moveWallet([group], wallet.id, index + (event.nativeEvent.actionName === 'increment' ? 1 : -1)))
              }
            />
          </LeadGlow>
        </ReorderItem>
      ))}
    </View>
  );
}

/** The guide's ring round the strip's first card, during onboarding's alerts step. */
function LeadGlow({ on, children }: { on: boolean; children: ReactNode }) {
  if (!on) return children;
  return (
    <GuideGlow
      screen="home"
      target="home.first-wallet"
      radius={22}
    >
      {children}
    </GuideGlow>
  );
}

function NewWalletTile({ onPress }: { onPress: () => void }) {
  const tokens = useThemeTokens();
  return (
    <Press
      testID={tid('home', 'wallets', 'new')}
      onPress={onPress}
      className="h-[96px] w-[96px] items-center justify-center gap-1.5 rounded-[22px] border-[1.5px] border-dashed"
      style={{ borderColor: withAlpha(tokens.onField, 0.4) }}
    >
      <View
        className="h-8 w-8 items-center justify-center rounded-full"
        style={{ backgroundColor: withAlpha(tokens.onField, 0.14) }}
      >
        <IconSymbol
          name="plus"
          size={20}
          color={tokens.onField}
        />
      </View>
      <Text className="text-[13px] leading-4 font-display-semibold text-on-field">New wallet</Text>
    </Press>
  );
}
