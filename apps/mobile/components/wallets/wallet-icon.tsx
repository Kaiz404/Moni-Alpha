import { Image } from 'expo-image';
import { View, type ColorValue } from 'react-native';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAppIcon } from '@/components/wallets/notification-source';
import { resolveWalletIcon } from '@/constants/wallet-form';
import { tid } from '@/lib/test-ids';
import { useWalletAppPackage } from '@/lib/wallets/wallet-link';

type WalletIconProps = {
  icon?: string | null;
  type?: string | null;
  size?: number;
  color: ColorValue;
};

export function WalletIcon({
  icon,
  type,
  size = 16,
  color,
}: WalletIconProps) {
  return (
    <IconSymbol
      color={color}
      name={resolveWalletIcon(icon, type)}
      size={size}
    />
  );
}

/**
 * A wallet's icon: the launcher icon of the app it reads alerts from, or its type glyph on a tile
 * when it links none or the phone can't show that app's icon.
 */
export function WalletBadge({
  wallet,
  app,
  size,
  radius,
  tileClassName,
  glyphSize,
  glyphColor,
}: {
  wallet: { id: string | null; type: string | null; icon?: string | null };
  /** The form's unsaved link; otherwise the wallet's stored one. */
  app?: string | null;
  size: number;
  radius: number;
  /** The glyph tile's fill. */
  tileClassName: string;
  glyphSize: number;
  glyphColor: ColorValue;
}) {
  const stored = useWalletAppPackage(wallet.id);
  const iconUri = useAppIcon(app === undefined ? stored : app);
  if (iconUri) {
    return (
      <Image
        testID={tid('wallet', 'badge', 'app')}
        accessibilityIgnoresInvertColors
        contentFit="cover"
        source={{ uri: iconUri }}
        style={{ borderRadius: radius, height: size, width: size }}
      />
    );
  }
  return (
    <View
      testID={tid('wallet', 'badge', 'type')}
      className={`items-center justify-center ${tileClassName}`}
      style={{ borderRadius: radius, height: size, width: size }}
    >
      <WalletIcon
        color={glyphColor}
        icon={wallet.icon}
        type={wallet.type}
        size={glyphSize}
      />
    </View>
  );
}
