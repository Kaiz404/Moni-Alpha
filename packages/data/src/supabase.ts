import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@repo/types/database';

/** The Supabase client both apps hand in: the Expo client on the phone, `@supabase/ssr`'s on the web. */
export type MoniSupabase = SupabaseClient<Database>;

/**
 * Offline, or the request never got an answer. PostgREST's client reports that as status 0. The
 * error's words are the platform's own (Chrome "Failed to fetch", Expo "fetch failed:
 * java.net.UnknownHostException…") and change between versions, so nothing reads them.
 */
export function gotNoAnswer(status: number | undefined): boolean {
  return status === 0;
}
