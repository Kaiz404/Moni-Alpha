import { Canvas } from '@shopify/react-native-skia';
import { useIsFocused } from 'expo-router';
import { View } from 'react-native';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { walletFinish, walletFinishes, type WalletFinish } from '@repo/design';

import { IconSymbol } from '@/components/ui/icon-symbol';
import type { BubbleTint } from '@/components/ui/nav-row';
import { Press, type PressProps } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { FinishArt } from '@/components/wallets/finish-art';
import { resolveWalletIcon } from '@/constants/wallet-form';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import type { TestId } from '@/lib/test-ids';
import { useMotionClock } from '@/lib/theme/motion-clock';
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
 * keeps one size. A moving finish runs on `clock` when a strip shares one, or on its own clock while
 * `moving` and its screen has focus.
 */
export function WalletCard({
  testID,
  wallet,
  name,
  balance,
  onPress,
  moving = false,
  clock,
  ...accessibility
}: {
  testID: TestId;
  wallet: FinanceWallet;
  /** The short name rows use: "Maybank" for "Maybank Savings". */
  name: string;
  balance: string;
  onPress: () => void;
  moving?: boolean;
  clock?: SharedValue<number>;
} & Pick<PressProps, 'accessibilityActions' | 'onAccessibilityAction'>) {
  const tokens = useThemeTokens();
  const tint = walletTint(wallet.cardStyleId, wallet.type);
  const finish = walletFinish(wallet.finish);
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
      {finish === 'plain' ? null : clock || !walletFinishes[finish].moving ? (
        <CardFinish
          finish={finish}
          color={color}
          clock={clock}
        />
      ) : (
        <OwnClockFinish
          finish={finish}
          color={color}
          moving={moving}
        />
      )}
      <View className="absolute left-3 right-3 top-3 flex-row items-center gap-2">
        <View className="h-[26px] w-[26px] items-center justify-center rounded-[8px] bg-primary-foreground">
          <IconSymbol
            name={resolveWalletIcon(null, wallet.type)}
            size={16}
            color={tokens.primary}
          />
        </View>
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

/** A card on its own, as Edit wallet's preview is, runs its finish while its screen has focus. */
function OwnClockFinish({ finish, color, moving }: { finish: WalletFinish; color: string; moving: boolean }) {
  const clock = useMotionClock(useIsFocused() && moving);
  return (
    <CardFinish
      finish={finish}
      color={color}
      clock={clock}
    />
  );
}
