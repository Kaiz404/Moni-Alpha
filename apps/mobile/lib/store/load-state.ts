import { syncState } from '@legendapp/state';
import { useValue } from '@legendapp/state/react';
import { loadStateOf, type FirstPull, type LoadState } from '@repo/core';

import { store } from '@/lib/store';
import { getRecordValues } from '@/lib/store/helpers';

type ScreenTable = 'wallets' | 'transactions';

/** What a screen drawn from these tables shows; the first is the one it is drawn from (see `loadStateOf`). */
export function useLoadState(tables: readonly ScreenTable[]): LoadState {
  return useValue(() =>
    loadStateOf(
      tables.map((table) => {
        const table$ = store.tables[table];
        const state = syncState(table$);
        const pull: FirstPull = state.isLoaded.get()
          ? 'landed'
          : state.error.get()
            ? 'refused'
            : store.unanswered$[table].get()
              ? 'unanswered'
              : 'out';
        return { pull, rows: getRecordValues(table$).length };
      }),
    ),
  );
}
