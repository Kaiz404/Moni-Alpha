import { deleteOldUserTraces, type Langfuse } from '../_shared/langfuse.ts';
import type { CheckIn } from '../_shared/sentry-cron.ts';

const OLDER_THAN_DAYS = 25;

export type SweepEnv = {
  /** `LANGFUSE_SWEEP_SECRET`, the bearer token pg_cron sends. */
  secret: string | undefined;
  langfuse: Langfuse | null;
  checkIn: CheckIn;
  /** 100 s by default: with both check-ins, well inside the free plan's 150 s wall clock, so the function answers before it is stopped. */
  timeoutMs?: number;
};

export type SweepAnswer = { status: number; body: { requested: number; error?: string } | { error: string } };

/**
 * One sweep for the bearer token `given`. Only a caller holding the secret reaches Langfuse or Sentry; the
 * run checks in to the `langfuse-sweep` cron monitor as it starts and with how it ended.
 */
export async function sweep(given: string, { secret, langfuse, checkIn, timeoutMs = 100_000 }: SweepEnv): Promise<SweepAnswer> {
  if (!secret) console.error('langfuse-sweep: LANGFUSE_SWEEP_SECRET is not set, so every call is refused');
  if (!secret || !(await sameSecret(given, secret))) return { status: 401, body: { error: 'Not allowed' } };

  await checkIn('in_progress');
  let answer: SweepAnswer = { status: 500, body: { error: 'Something went wrong' } };
  try {
    answer = await deleteOld(langfuse, timeoutMs);
    return answer;
  } finally {
    await checkIn(answer.status === 200 ? 'ok' : 'error');
  }
}

async function deleteOld(langfuse: Langfuse | null, timeoutMs: number): Promise<SweepAnswer> {
  if (!langfuse) return { status: 500, body: { error: 'Langfuse secrets are not set' } };
  const result = await deleteOldUserTraces(langfuse, { environment: 'production', olderThanDays: OLDER_THAN_DAYS }, timeoutMs);
  if (result.error) {
    console.error(`langfuse-sweep: stopped after ${result.requested} traces requested: ${result.error}`);
    return { status: 502, body: result };
  }
  console.log(`langfuse-sweep: traces requested: ${result.requested}`);
  return { status: 200, body: result };
}

async function sameSecret(given: string, secret: string): Promise<boolean> {
  const digest = async (text: string) =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  const [a, b] = await Promise.all([digest(given), digest(secret)]);
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) === 0;
}
