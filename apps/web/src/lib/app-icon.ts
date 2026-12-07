import { appIcons, type AppIcons } from '@repo/data';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

type LinkedWallet = { userId: string; notificationPackage: string | null };

let icons: AppIcons | null = null;

/** A wallet's app as one key, so a badge knows which wallet its signed link was for. */
function keyOf(wallet: LinkedWallet | null | undefined): string | null {
  return wallet?.notificationPackage ? `${wallet.userId}/${wallet.notificationPackage}` : null;
}

type Signed = { key: string; url: string | null };

/** The icon to draw for a wallet, given the last link signed: only one signed for this wallet's app. */
export function shownAppIcon(wallet: LinkedWallet | null | undefined, signed: Signed | undefined): string | null {
  const key = keyOf(wallet);
  return key !== null && signed?.key === key ? signed.url : null;
}

/**
 * The launcher icon the phone uploaded for the banking app a wallet links, or null: none linked, none
 * uploaded, or the bucket not made yet. Each icon is asked for once a session.
 */
export function useWalletAppIcon(wallet: LinkedWallet | null | undefined): string | null {
  const [signed, setSigned] = useState<Signed>();
  const userId = wallet?.userId ?? '';
  const notificationPackage = wallet?.notificationPackage ?? null;
  const key = keyOf(wallet);
  useEffect(() => {
    if (key === null) return;
    let live = true;
    icons ??= appIcons(createClient());
    void icons({ userId, notificationPackage }).then((url) => {
      if (live) setSigned({ key, url });
    });
    return () => {
      live = false;
    };
  }, [key, userId, notificationPackage]);
  return shownAppIcon(wallet, signed);
}
