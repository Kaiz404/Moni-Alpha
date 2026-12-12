import { useEffect } from 'react';
import { AppState } from 'react-native';
import { addNetworkStateListener } from 'expo-network';
import { observe } from '@legendapp/state';
import { useAuth } from '@/lib/auth/auth-context';
import { authReady$, enableStoreSync, store, wallets$ } from '@/lib/store';
import { startFinanceProjection } from '@/lib/finance/projection';
import { repairDebtCurrencies } from '@/lib/finance/integrity';
import { reconcileDebtTransactions } from '@/lib/supabase/debts';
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

    authReady$.set(true);
    void enableStoreSync({ fullReset: true })
      .then(() => {
        if (cancelled) return;
        stopProjection = startFinanceProjection();
        repairDebtCurrencies();
        // A previous offline write may have made the debt activity before its cash
        // mirror. This is a post-sync repair, never a read-side effect.
        void reconcileDebtTransactions().catch(() => {});
      })
      .catch(() => {});
    refreshLinkedPackagesFromStore();
    void fillLinkedAppIcons().catch(() => {});
    void syncDefaultWalletFromProfile().catch(() => {});

    const walletsDispose = observe(() => {
      wallets$.get();
      refreshLinkedPackagesFromStore();
    });

    const networkBack = addNetworkStateListener(({ isConnected, isInternetReachable }) => {
      if (isConnected && isInternetReachable !== false) store.retryWrites();
    });
    const appBack = AppState.addEventListener('change', (state) => {
      if (state === 'active') store.retryWrites();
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
