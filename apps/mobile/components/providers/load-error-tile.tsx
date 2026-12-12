import { EmptyTile } from '@/components/ui/empty-tile';
import { store } from '@/lib/store';
import { tid, type Screen } from '@/lib/test-ids';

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
        onPress: () => void store.retryNow(),
      }}
      className={`bg-card ${className ?? ''}`}
    />
  );
}
