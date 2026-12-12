import { useEffect } from 'react';
import { AppState } from 'react-native';
import { addNetworkStateListener } from 'expo-network';
import { observe } from '@legendapp/state';
import { repairDebtMirrors } from '@repo/data';
import { useAuth } from '@/lib/auth/auth-context';
import { startStoreSync } from '@/lib/auth/device-account';
import { store, wallets$ } from '@/lib/store';
import { startFinanceProjection } from '@/lib/finance/projection';
import { repairDebtCurrencies } from '@/lib/finance/integrity';
import { fillLinkedAppIcons } from '@/lib/notifications/installed-apps';
import { refreshLinkedPackagesFromStore } from '@/lib/notifications/linked-packages-cache';
import { syncDefaultWalletFromProfile } from '@/lib/wallets/default-wallet';

/**
 * Keeps synced table roots observed (required for Legend-State remote sync)
 * and triggers a Supabase pull whenever the signed-in user changes.
 */
export function StoreSyncActivator() {
  const { user } = useAuth();
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    let stopProjection: (() => void) | undefined;
    let cancelled = false;

    // Observe roots before enabling sync so Legend-State does not skip remote I/O.
    const disposers = store.all.map((obs$) =>
      observe(() => {
        obs$.get();
      }),
    );

    void startStoreSync({ fullReset: true })
      .then(() => {
        if (cancelled) return;
        stopProjection = startFinanceProjection();
      })
      .catch(() => {});
    // Store sync resolves before its pulls land, so the repairs wait for this account's rows.
    void store.whenPulled(['wallets', 'debts', 'debt_activities']).then((landed) => {
      if (landed && !cancelled) repairDebtCurrencies();
    });
    void repairDebtMirrors(store).catch(() => {});
    refreshLinkedPackagesFromStore();
    void fillLinkedAppIcons().catch(() => {});
    void syncDefaultWalletFromProfile().catch(() => {});

    const walletsDispose = observe(() => {
      wallets$.get();
      refreshLinkedPackagesFromStore();
    });

    const networkBack = addNetworkStateListener(({ isConnected, isInternetReachable }) => {
      if (isConnected && isInternetReachable !== false) store.wake();
    });
    const appBack = AppState.addEventListener('change', (state) => {
      if (state === 'active') store.wake();
    });

    return () => {
      cancelled = true;
      networkBack.remove();
      appBack.remove();
      stopProjection?.();
      walletsDispose();
      for (const dispose of disposers) {
        dispose();
      }
    };
  }, [userId]);

  return null;
}
