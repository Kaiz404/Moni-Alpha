import { useValue } from '@legendapp/state/react';
import { useEffect } from 'react';

import { useAuth } from '@/lib/auth/auth-context';
import { financeOverview$, pendingProposals$ } from '@/lib/finance/selectors';
import { celebrateCaught, type Caught } from '@/lib/onboarding/guide-moment';
import { alertsOutcome$ } from '@/lib/onboarding/guide-store';

type FirstCaught = { app: string | null; open: Caught; key: string };

/**
 * Watches for the first payment Moni catches from a bank alert, added or waiting in Review, and
 * celebrates it once. Only an account whose guide turned alerts on is watched.
 */
export function useCaughtMoment(): void {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const first = useValue((): FirstCaught | null => {
    if (!userId || alertsOutcome$.get() !== 'done') return null;
    const overview = financeOverview$(userId).get();
    const appOf = (walletId: string | null) =>
      overview.wallets.find((wallet) => wallet.id === walletId)?.notificationAppLabel ?? null;
    const added = overview.transactions.find((tx) => tx.metadata.source === 'notification');
    if (added)
      return {
        key: added.id,
        app: appOf(added.walletId),
        open: { kind: 'transaction', id: added.id },
      };
    const waiting = pendingProposals$(userId)
      .get()
      .find((proposal) => proposal.sourceType === 'notification');
    if (waiting)
      return {
        key: waiting.id,
        app: appOf(waiting.walletId),
        open: { kind: 'review', id: waiting.id },
      };
    return null;
  });
  const key = first?.key ?? null;
  useEffect(() => {
    if (userId && first) celebrateCaught(userId, first.app, first.open);
    // Only a new first catch matters; the rest of `first` follows its key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, key]);
}
