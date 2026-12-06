import { assertEquals } from 'jsr:@std/assert@1';

import type { Langfuse } from '../_shared/langfuse.ts';
import type { CronStatus } from '../_shared/sentry-cron.ts';
import { sweep } from './sweep.ts';

/** A Langfuse with one old production trace, whose deletes answer `deleteStatus`. */
function langfuse({ deleteStatus = 200 } = {}): Langfuse {
  const fetch = (_input: string | URL | Request, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    if (method === 'GET') return Promise.resolve(Response.json({ data: [{ traceId: 't1', userId: 'u1' }], meta: {} }));
    return Promise.resolve(Response.json({}, { status: deleteStatus }));
  };
  return { baseUrl: 'https://jp.cloud.langfuse.com', publicKey: 'pk', secretKey: 'sk', fetch: fetch as typeof globalThis.fetch };
}

function recorder() {
  const statuses: CronStatus[] = [];
  return { statuses, checkIn: (status: CronStatus) => (statuses.push(status), Promise.resolve()) };
}

Deno.test('a sweep checks in as it starts and ok when Langfuse took every delete', async () => {
  const sentry = recorder();
  const answer = await sweep('s3cret', { secret: 's3cret', langfuse: langfuse(), checkIn: sentry.checkIn });
  assertEquals([answer, sentry.statuses], [{ status: 200, body: { requested: 1 } }, ['in_progress', 'ok']]);
});

Deno.test('a sweep Langfuse stopped short checks in error', async () => {
  const sentry = recorder();
  const answer = await sweep('s3cret', { secret: 's3cret', langfuse: langfuse({ deleteStatus: 429 }), checkIn: sentry.checkIn });
  assertEquals(
    [answer, sentry.statuses],
    [{ status: 502, body: { requested: 0, error: 'DELETE /api/public/traces answered 429' } }, ['in_progress', 'error']],
  );
});

Deno.test('a sweep without Langfuse keys checks in error', async () => {
  const sentry = recorder();
  const answer = await sweep('s3cret', { secret: 's3cret', langfuse: null, checkIn: sentry.checkIn });
  assertEquals([answer, sentry.statuses], [{ status: 500, body: { error: 'Langfuse secrets are not set' } }, ['in_progress', 'error']]);
});

Deno.test('a call without the secret gets 401 and never reaches Sentry, set or unset', async () => {
  for (const [given, secret] of [['', 's3cret'], ['wrong', 's3cret'], ['', undefined], ['anything', undefined], ['', '']]) {
    const sentry = recorder();
    const answer = await sweep(given!, { secret, langfuse: langfuse(), checkIn: sentry.checkIn });
    assertEquals([answer, sentry.statuses], [{ status: 401, body: { error: 'Not allowed' } }, []], `${given} vs ${secret}`);
  }
});
