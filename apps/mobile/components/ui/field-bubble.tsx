import type { ReactNode } from 'react';
import { View } from 'react-native';

import { WalletRoundBadge } from '@/components/wallets/wallet-icon';
import type { FinanceWallet } from '@repo/core';

/** The 32 tint circle that leads a capture field: the category, the wallet, the date. */
export function FieldBubble({
  color,
  children,
}: {
  color: string;
  children: ReactNode;
}) {
  return (
    <View
      className="h-8 w-8 items-center justify-center rounded-full"
      style={{ backgroundColor: color }}
    >
      {children}
    </View>
  );
}

/** A capture field's wallet: its linked app's icon, else its type glyph on its card's tint. */
export function WalletBubble({ wallet }: { wallet: FinanceWallet }) {
  return <WalletRoundBadge wallet={wallet} size={32} />;
}
