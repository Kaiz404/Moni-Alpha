// Deletes production AI traces older than 25 days, so no user's request record outlives the 30 days that
// account deletion can reach on Langfuse Hobby. pg_cron calls it daily with the shared secret
// (private.request_langfuse_sweep). Safe to rerun: a cut-short run is caught up by the next.
import { json, serve } from '../_shared/http.ts';
import { langfuseFromEnv } from '../_shared/langfuse.ts';
import { cronRun } from '../_shared/sentry-cron.ts';
import { sweep } from './sweep.ts';

serve(async (req) => {
  const given = /^Bearer (.+)$/.exec(req.headers.get('Authorization') ?? '')?.[1] ?? '';
  const { status, body } = await sweep(given, {
    secret: Deno.env.get('LANGFUSE_SWEEP_SECRET'),
    langfuse: langfuseFromEnv(),
    checkIn: cronRun(Deno.env.get('SENTRY_CRON_DSN'), 'langfuse-sweep'),
  });
  return json(body, status);
});
