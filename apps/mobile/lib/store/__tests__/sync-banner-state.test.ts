import { syncBannerState } from '@/lib/store/sync-banner-state';

const online = { isConnected: true, isInternetReachable: true };
const ok = { failedPull: false, waiting: 0, refused: 0 };
const trying = { failedPull: false, waiting: 2, refused: 0 };

describe('syncBannerState', () => {
  it('shows nothing while online and syncing', () => {
    expect(syncBannerState(online, ok)).toBeNull();
    expect(syncBannerState(online, trying)).toEqual({ kind: 'syncError', pending: 2, retry: true });
  });

  it('offers Retry only when a pull failed or a write is still trying, not for refused writes alone', () => {
    expect(syncBannerState(online, { failedPull: false, waiting: 0, refused: 1 })).toEqual({
      kind: 'syncError',
      pending: 1,
      retry: false,
    });
    expect(syncBannerState(online, { failedPull: false, waiting: 1, refused: 1 })).toEqual({
      kind: 'syncError',
      pending: 2,
      retry: true,
    });
    expect(syncBannerState(online, { failedPull: true, waiting: 0, refused: 1 })).toEqual({
      kind: 'syncError',
      pending: 1,
      retry: true,
    });
    expect(syncBannerState(online, { failedPull: true, waiting: 0, refused: 0 })).toEqual({
      kind: 'syncError',
      pending: 0,
      retry: true,
    });
  });

  it('says offline with no connection or no internet, even when sync failed', () => {
    expect(syncBannerState({ isConnected: false, isInternetReachable: false }, ok)).toEqual({
      kind: 'offline',
    });
    expect(syncBannerState({ isConnected: true, isInternetReachable: false }, trying)).toEqual({
      kind: 'offline',
    });
  });

  it('treats a network state not yet known as online', () => {
    expect(syncBannerState({}, ok)).toBeNull();
    expect(syncBannerState({ isConnected: true }, trying)).toEqual({ kind: 'syncError', pending: 2, retry: true });
  });
});
