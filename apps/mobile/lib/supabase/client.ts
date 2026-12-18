import { createClient } from '@supabase/supabase-js';
import type { Database } from '@repo/types/database';
import { authMMKV } from '@/lib/mmkv/auth';
import { setObservedUser } from '@/lib/observability/sentry';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

export const supabase = createClient<Database>(supabaseUrl, supabasePublishableKey, {
  auth: {
    storage: authMMKV,
    // Off, auth-js would run its refresh timer in every runtime, the headless capture one too; ForegroundTokenRefresh
    // runs it while the app is in the front, and getSession() refreshes an expired token on demand everywhere else.
    autoRefreshToken: false,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Every runtime that loads the client, the headless capture one too, tags its reports with the user id.
supabase.auth.onAuthStateChange((_event, session) => setObservedUser(session?.user.id ?? null));

export async function getUserId(): Promise<string | null> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.user.id ?? null;
}
