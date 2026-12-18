import { useEffect } from 'react';
import { AppState } from 'react-native';

import { supabase } from '@/lib/supabase/client';

/**
 * Supabase's React Native pattern: the access token refreshes on a timer only while Moni is in the
 * front. It lives in the UI tree because the client also loads in the headless runtime, which has no
 * foreground; there `getSession()` and the store's `reauth` refresh an expired token on demand.
 */
export function ForegroundTokenRefresh() {
  useEffect(() => {
    const follow = (state: string | null | undefined) => {
      if (state === 'active') void supabase.auth.startAutoRefresh();
      else void supabase.auth.stopAutoRefresh();
    };
    follow(AppState.currentState);
    const subscription = AppState.addEventListener('change', follow);
    return () => {
      subscription.remove();
      void supabase.auth.stopAutoRefresh();
    };
  }, []);

  return null;
}
