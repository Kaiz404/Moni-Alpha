import type { NetworkState } from 'expo-network';

/** What the banner under a tab root's header says (V2F-States, Offline and sync). */
export type SyncBannerState =
  | { kind: 'offline' }
  | { kind: 'syncError'; pending: number; retry: boolean }
  | null;

/**
 * Offline wins over a sync error: without a network every sync fails, and the
 * offline banner already says changes wait on this phone. An unknown network
 * state counts as online so the banner never flashes while the phone checks.
 * Retry is offered only when it can do something: a failed pull, or a write
 * still trying. A write Supabase refused goes again only when the app next opens.
 */
export function syncBannerState(
  network: Pick<NetworkState, 'isConnected' | 'isInternetReachable'>,
  sync: { failedPull: boolean; waiting: number; refused: number },
): SyncBannerState {
  if (network.isConnected === false || network.isInternetReachable === false) {
    return { kind: 'offline' };
  }
  const pending = sync.waiting + sync.refused;
  if (!sync.failedPull && pending === 0) return null;
  return { kind: 'syncError', pending, retry: sync.failedPull || sync.waiting > 0 };
}
