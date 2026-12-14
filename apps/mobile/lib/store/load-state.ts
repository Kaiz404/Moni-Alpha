import { useValue } from '@legendapp/state/react';
import { loadStateOf, type LoadState } from '@repo/core';

import { store } from '@/lib/store';
import { getRecordValues } from '@/lib/store/helpers';

type ScreenTable = 'wallets' | 'transactions';

/** What a screen drawn from these tables shows; the first is the one it is drawn from (see `loadStateOf`). */
export function useLoadState(tables: readonly ScreenTable[]): LoadState {
  return useValue(() =>
    loadStateOf(tables.map((table) => ({ pull: store.firstPull(table), rows: getRecordValues(store.tables[table]).length }))),
  );
}
