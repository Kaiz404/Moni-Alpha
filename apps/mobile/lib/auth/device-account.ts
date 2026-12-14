import { pruneCompleted } from '@/lib/ai/processing-queue';
import { syncBillReminders } from '@/lib/notifications/bill-reminder';
import { store } from '@/lib/store';
import { clearDefaultWalletCache } from '@/lib/wallets/default-wallet';

/**
 * What this phone keeps for an account outside the store. It goes when the account signs out, and
 * when another signs in after a session that ended without Sign out.
 */
export async function forgetAccountOnDevice(): Promise<void> {
  clearDefaultWalletCache();
  // A capture waiting on the backend must not land in the next account on this phone.
  pruneCompleted();
  await syncBillReminders([]).catch(() => {});
  await import('@/lib/notifications/evening')
    .then(({ syncEveningNotifications }) => syncEveningNotifications([]))
    .catch(() => {});
}

/** Starts sync for the signed-in user, in the app and headless. */
export const startStoreSync = (options?: { fullReset?: boolean }) =>
  store.startSync(options, { beforeClear: forgetAccountOnDevice });
