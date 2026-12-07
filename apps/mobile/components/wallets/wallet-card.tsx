import { Canvas } from '@shopify/react-native-skia';
import { View } from 'react-native';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import type { WalletFinish } from '@repo/design';

import type { BubbleTint } from '@/components/ui/nav-row';
import { Press, type PressProps } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { FinishArt } from '@/components/wallets/finish-art';
import { WalletBadge } from '@/components/wallets/wallet-icon';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import type { TestId } from '@/lib/test-ids';
import { type FinanceWallet, walletTint } from '@repo/core';

/** A wallet's colour as a fill: its 42 list bubble and its Home card. */
export const WALLET_TINT_CLASS: Record<BubbleTint, string> = {
  sand: 'bg-sand',
  mint: 'bg-mint',
  lemon: 'bg-lemon',
  lilac: 'bg-lilac',
  peach: 'bg-peach',
  coral: 'bg-coral',
  sky: 'bg-sky',
  aqua: 'bg-aqua',
};

export const WALLET_CARD_WIDTH = 148;
export const WALLET_CARD_HEIGHT = 96;

/**
 * XW-WalletCardStyle-Final: the wallet's colour with its finish (Soft's two blobs unless the wallet
 * has another, CU-Wallets), a type badge, the name and the balance in its own currency. The card
 * keeps one size. A moving finish runs on the strip's shared `clock`. The badge is the linked app's
 * icon when the wallet reads alerts from one.
 */
export function WalletCard({
  testID,
  wallet,
  name,
  balance,
  onPress,
  clock,
  ...accessibility
}: {
  testID: TestId;
  wallet: FinanceWallet;
  /** The short name rows use: "Maybank" for "Maybank Savings". */
  name: string;
  balance: string;
  onPress: () => void;
  clock?: SharedValue<number>;
} & Pick<PressProps, 'accessibilityActions' | 'onAccessibilityAction'>) {
  const tokens = useThemeTokens();
  const tint = walletTint(wallet.cardStyleId, wallet.type);
  const { finish } = wallet;
  const color = tokens[tint];
  return (
    <Press
      testID={testID}
      accessibilityLabel={`${wallet.name}, ${balance}`}
      onPress={onPress}
      {...accessibility}
      pressedClassName="bg-transparent"
      className={`h-[96px] w-[148px] overflow-hidden rounded-[22px] ${WALLET_TINT_CLASS[tint]}`}
    >
      {finish === 'plain' ? null : (
        <CardFinish
          finish={finish}
          color={color}
          clock={clock}
        />
      )}
      <View className="absolute left-3 right-3 top-3 flex-row items-center gap-2">
        <WalletBadge
          wallet={{ id: wallet.id, type: wallet.type }}
          size={26}
          radius={8}
          tileClassName="bg-primary-foreground"
          glyphSize={16}
          glyphColor={tokens.primary}
        />
        <Text
          numberOfLines={1}
          className="min-w-0 flex-1 text-[14px] leading-[18px] font-display-semibold text-on-category"
        >
          {name}
        </Text>
      </View>
      <Text
        numberOfLines={1}
        className="absolute bottom-3 left-3.5 right-3 text-[18px] leading-[22px] font-display-bold text-on-category"
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {balance}
      </Text>
    </Press>
  );
}

function CardFinish({ finish, color, clock }: { finish: WalletFinish; color: string; clock?: SharedValue<number> }) {
  const resting = useSharedValue(0);
  return (
    <Canvas
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, top: 0, width: WALLET_CARD_WIDTH, height: WALLET_CARD_HEIGHT }}
    >
      <FinishArt
        finish={finish}
        color={color}
        width={WALLET_CARD_WIDTH}
        height={WALLET_CARD_HEIGHT}
        clock={clock ?? resting}
      />
    </Canvas>
  );
}
