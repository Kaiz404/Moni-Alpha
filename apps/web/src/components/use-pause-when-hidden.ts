'use client';

import { useEffect } from 'react';

let users = 0;

function sync() {
  if (document.hidden) document.documentElement.dataset.tabHidden = '';
  else delete document.documentElement.dataset.tabHidden;
}

/**
 * Marks `<html data-tab-hidden>` while the tab is hidden, so moving drawings (the field's backgrounds,
 * the wallet finishes) pause in CSS. Whatever draws one calls it; the mark lives while any of them is mounted.
 */
export function usePauseWhenHidden() {
  useEffect(() => {
    if (users++ === 0) document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      if (--users > 0) return;
      document.removeEventListener('visibilitychange', sync);
      delete document.documentElement.dataset.tabHidden;
    };
  }, []);
}
