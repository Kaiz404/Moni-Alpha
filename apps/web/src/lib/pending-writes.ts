import { syncState, type ObservableParam } from '@legendapp/state';

/** Rows written in this tab that the server hasn't taken yet, across the given synced tables. */
export function pendingWrites(tables: readonly ObservableParam[]): number {
  return tables.reduce((sum, table$) => sum + (syncState(table$).numPendingSets.get() ?? 0), 0);
}

/**
 * The tab keeps unsent writes in memory only, so leaving it while one is out loses it. The browser
 * shows its own "Leave site?" text when the event is cancelled; with everything saved it stays quiet.
 */
export function warnWhilePending(tables: readonly ObservableParam[]): (event: BeforeUnloadEvent) => void {
  return (event) => {
    if (pendingWrites(tables) === 0) return;
    event.preventDefault();
    // Older Chromium and Safari ask only when returnValue is set.
    event.returnValue = true;
  };
}
