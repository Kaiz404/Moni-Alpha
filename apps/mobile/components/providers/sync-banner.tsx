import { syncState } from '@legendapp/state';
import { useSelector } from '@legendapp/state/react';
import { useNetworkState } from 'expo-network';

import { Banner } from '@/components/ui/banner';
import { store, transactions$ } from '@/lib/store';
import { syncBannerState } from '@/lib/store/sync-banner-state';
import { tid, type Screen } from '@/lib/test-ids';

/** Sends what is waiting, then pulls the transactions again. */
export function retrySync() {
  store.retryWrites();
  void syncState(transactions$).sync();
}

export function SyncBanner({
  screen,
  className,
}: {
  screen: Screen;
  className?: string;
}) {
  const network = useNetworkState();
  const unsent = useSelector(() => store.unsentWrites$.get());
  const refused = useSelector(() => store.refusedWrites$.get());
  const failedPull = useSelector(() => !!syncState(transactions$).error.get());
  const banner = syncBannerState(network, { failedPull, unsent, refused });
  if (!banner) return null;
  if (banner.kind === 'offline') {
    return (
      <Banner
        tone="offline"
        className={className}
        title="You're offline."
        body="New spends save here and sync later."
      />
    );
  }
  const { pending, retry } = banner;
  return (
    <Banner
      tone="syncError"
      className={className}
      title={
        pending > 0
          ? `Couldn't sync ${pending} ${pending === 1 ? 'change' : 'changes'}.`
          : "Couldn't sync."
      }
      body={
        retry
          ? "It's safe on this phone."
          : "It's safe on this phone. Moni tries again next time it opens."
      }
      action={
        retry
          ? {
              testID: tid(screen, 'sync', 'retry'),
              label: 'Retry',
              onPress: retrySync,
            }
          : undefined
      }
    />
  );
}
