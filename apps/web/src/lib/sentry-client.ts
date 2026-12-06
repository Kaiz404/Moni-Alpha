import * as Sentry from '@sentry/nextjs';
import { attachBrowserSentry, sentryOptions } from '@/lib/sentry';
import { createClient } from '@/lib/supabase/client';

/** Starts the browser SDK and keeps its user in step with the Supabase session: the user id, nothing else. */
export function startBrowserSentry(dsn: string): void {
  Sentry.init(sentryOptions(dsn));
  attachBrowserSentry(Sentry);
  createClient().auth.onAuthStateChange((_event, session) => {
    Sentry.setUser(session?.user ? { id: session.user.id } : null);
  });
}
