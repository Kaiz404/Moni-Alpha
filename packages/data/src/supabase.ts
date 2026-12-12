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

/** Client errors a server or proxy sends for a failure that passes: a timeout, too early, too many requests. */
const PASSING_STATUSES: ReadonlySet<number> = new Set([408, 425, 429]);

/**
 * Supabase itself turned the request down: PostgREST answered a client error carrying its own or
 * Postgres's code (row-level security, a check, a column it lacks). Anything else passes: no answer,
 * a server error, a timeout or rate limit, and an answer PostgREST didn't write, such as a proxy's or
 * a Wi-Fi sign-in page, which its client reports with no code.
 */
export function wasRefused(status: number | undefined, code: string | undefined): boolean {
  return !!code && status !== undefined && status >= 400 && status < 500 && !PASSING_STATUSES.has(status);
}
