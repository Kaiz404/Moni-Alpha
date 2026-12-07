import type { ReactNode } from 'react';
import { useWalletAppIcon } from '@/lib/app-icon';

/**
 * A wallet's icon, as on the phone: the launcher icon of the banking app it links, which the phone uploads,
 * or `children`, its type glyph, when it links none or no icon is uploaded yet.
 */
export function WalletBadge({
  wallet,
  size,
  radius,
  children,
}: {
  /** Null or left out: a wallet not saved yet. */
  wallet: { userId: string; notificationPackage: string | null } | null | undefined;
  size: number;
  radius: number;
  children: ReactNode;
}) {
  const icon = useWalletAppIcon(wallet);
  if (!icon) return children;
  // eslint-disable-next-line @next/next/no-img-element -- a signed link to the user's own icon in storage
  return <img src={icon} alt="" width={size} height={size} style={{ flex: 'none', display: 'block', objectFit: 'cover', borderRadius: radius }} />;
}
