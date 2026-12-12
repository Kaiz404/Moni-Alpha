import { syncState } from '@legendapp/state';
import { useSelector } from '@legendapp/state/react';

import { retrySync } from '@/components/providers/sync-banner';
import { EmptyTile } from '@/components/ui/empty-tile';
import { transactions$ } from '@/lib/store';
import { tid, type Screen } from '@/lib/test-ids';

/**
 * The first transactions read failed and this phone holds none, so a zero or "No spending yet" would be false
 * (rule M4). Once a pull lands, a later error is the sync banner's.
 */
export function useFirstReadFailed(saved: number): boolean {
  const failed = useSelector(() => {
    const state = syncState(transactions$);
    return !!state.error.get() && !state.isLoaded.get();
  });
  return failed && saved === 0;
}

/** Said in the place of what failed, in the web's words, with Try again to send and pull once more. */
export function LoadErrorTile({
  screen,
  what,
  className,
}: {
  screen: Screen;
  what: string;
  className?: string;
}) {
  return (
    <EmptyTile
      icon="cloud-alert-outline"
      title={`Couldn't load ${what}`}
      action={{
        testID: tid(screen, 'load', 'retry'),
        label: 'Try again',
        icon: 'refresh',
        onPress: retrySync,
      }}
      className={`bg-card ${className ?? ''}`}
    />
  );
}
