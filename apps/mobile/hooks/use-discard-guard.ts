import { DISCARD_CHANGES } from '@repo/core';
import { usePreventRemove } from 'expo-router';
import { useCallback, useState } from 'react';

import { openSheet } from '@/lib/sheet/sheet-store';

let asking = false;

/** True while "Discard changes?" is up: an open in-place field keeps its draft through the keyboard closing. */
export function askingToDiscard(): boolean {
  return asking;
}

/**
 * While `changed`, every way off the page (the header's back, Android's back, a swipe) asks
 * "Discard changes?" in a sheet first (#264). Returns `leave`, which runs its navigation without
 * asking: a save or a delete goes through it.
 */
export function useDiscardGuard(changed: boolean): (go: () => void) => void {
  const [leaving, setLeaving] = useState(false);
  const allow = usePreventRemove(changed && !leaving, ({ repeat }) => {
    asking = true;
    void openSheet({
      kind: 'confirm',
      title: DISCARD_CHANGES.title,
      cancelLabel: DISCARD_CHANGES.keep,
      confirmLabel: DISCARD_CHANGES.discard,
      destructive: true,
    }).then((discard) => {
      asking = false;
      if (!discard) return;
      setLeaving(true);
      repeat();
    });
  });
  return useCallback(
    (go: () => void) => {
      setLeaving(true);
      allow();
      go();
    },
    [allow],
  );
}
