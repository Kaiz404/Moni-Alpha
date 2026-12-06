// Deletes production AI traces older than 25 days, so no user's request record outlives the 30 days that
// account deletion can reach on Langfuse Hobby. pg_cron calls it daily with the shared secret
// (private.request_langfuse_sweep). Safe to rerun: a cut-short run is caught up by the next.
import { fail, json, serve } from '../_shared/http.ts';
import { deleteOldUserTraces, langfuseFromEnv } from '../_shared/langfuse.ts';

const OLDER_THAN_DAYS = 25;

serve(async (req) => {
  const secret = Deno.env.get('LANGFUSE_SWEEP_SECRET');
  if (!secret) return fail('LANGFUSE_SWEEP_SECRET is not set', 500);
  const given = /^Bearer (.+)$/.exec(req.headers.get('Authorization') ?? '')?.[1] ?? '';
  if (!(await sameSecret(given, secret))) return fail('Not allowed', 401);

  const langfuse = langfuseFromEnv();
  if (!langfuse) return fail('Langfuse secrets are not set', 500);
  // Well inside the free plan's 150 s wall clock, so the function answers before it is stopped.
  const result = await deleteOldUserTraces(langfuse, { environment: 'production', olderThanDays: OLDER_THAN_DAYS }, 100_000);
  if (result.error) {
    console.error(`langfuse-sweep: stopped after ${result.requested} traces requested: ${result.error}`);
    return json(result, 502);
  }
  console.log(`langfuse-sweep: traces requested: ${result.requested}`);
  return json(result);
});

async function sameSecret(given: string, secret: string): Promise<boolean> {
  const digest = async (text: string) =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  const [a, b] = await Promise.all([digest(given), digest(secret)]);
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) === 0;
}
