import { router } from 'expo-router';

import type { LinkedWallet } from '@/components/capture-sources/use-linked-apps';
import { walletForApp, type MissedTransactionParams } from '@/lib/notifications/missed-report';

function openTypeIt(params: MissedTransactionParams) {
  router.push({ pathname: '/transaction/new', params });
}

function sourceParams(packageName: string, wallets: readonly LinkedWallet[]) {
  const wallet = walletForApp(packageName, wallets);
  return { missedFrom: packageName, ...(wallet ? { walletId: wallet.id } : {}) };
}

/** Type it for one source: the wallet it feeds, ready for the amount. */
export function reportMissedFrom(packageName: string, wallets: readonly LinkedWallet[]) {
  openTypeIt(sourceParams(packageName, wallets));
}
