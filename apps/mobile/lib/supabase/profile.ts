import { syncState, when } from '@legendapp/state';
import { fetchProfilePreferences, updateProfilePreferences } from '@repo/data';
import type { UserPreferences } from '@repo/types';
import { authReady$, profilePreferences$ } from '@/lib/store';
import { supabase } from '@/lib/supabase/client';

/** How long a read waits for the store's own pull before it asks Supabase itself. */
const STORE_WAIT_MS = 8_000;

/**
 * The signed-in account's preferences from the synced store, once its profile pull has landed. The store
 * is cleared on sign-out and holds back `authReady$` until the next account is in, so a wait never
 * answers with the last account's profile. A pull that doesn't land in time falls back to one direct read.
 */
export async function getProfilePreferences(): Promise<UserPreferences> {
  const landed = when(() => authReady$.get() && syncState(profilePreferences$).isLoaded.get());
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), STORE_WAIT_MS);
  });
  const inStore = await Promise.race([landed.then(() => true), timedOut]);
  clearTimeout(timer);
  const stored = inStore ? profilePreferences$.peek() : undefined;
  return stored ?? fetchProfilePreferences(supabase);
}

export async function ensureFinanceTimezone(): Promise<string> {
  const current = await getProfilePreferences();
  if (current.finance_timezone) return current.finance_timezone;
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  profilePreferences$.set(await updateProfilePreferences(supabase, { finance_timezone: timezone }));
  return timezone;
}
