import { assertEquals } from 'jsr:@std/assert@1';

import { cronRun } from './sentry-cron.ts';

const DSN = 'https://abc123@o1.ingest.de.sentry.io/4512556260851792';

function recordingFetch(answer: (url: URL) => Promise<Response>) {
  const urls: URL[] = [];
  const fetch = (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : input);
    urls.push(url);
    return answer(url);
  };
  return { fetch: fetch as typeof globalThis.fetch, urls };
}

Deno.test('a run checks in to the endpoint the DSN names, under one check-in id', async () => {
  const sentry = recordingFetch(() => Promise.resolve(new Response('{}', { status: 202 })));
  const checkIn = cronRun(DSN, 'langfuse-sweep', { fetch: sentry.fetch });
  await checkIn('in_progress');
  await checkIn('ok');
  assertEquals(
    sentry.urls.map((url) => `${url.origin}${url.pathname} ${url.searchParams.get('status')}`),
    [
      'https://o1.ingest.de.sentry.io/api/4512556260851792/cron/langfuse-sweep/abc123/ in_progress',
      'https://o1.ingest.de.sentry.io/api/4512556260851792/cron/langfuse-sweep/abc123/ ok',
    ],
  );
  const [start, end] = sentry.urls.map((url) => url.searchParams.get('check_in_id'));
  assertEquals(start === end && /^[0-9a-f-]{36}$/.test(start ?? ''), true);
});

Deno.test('a Sentry that refuses, fails or hangs never throws and never holds the run past the timeout', async () => {
  const answers = [
    () => Promise.resolve(new Response('rate limited', { status: 429 })),
    () => Promise.reject(new TypeError('network down')),
    () => new Promise<Response>(() => {}),
  ];
  for (const answer of answers) {
    const sentry = recordingFetch(answer);
    const started = Date.now();
    const checkIn = cronRun(DSN, 'langfuse-sweep', { fetch: sentry.fetch, timeoutMs: 50 });
    const settled = await Promise.race([
      checkIn('error').then(() => 'resolved'),
      new Promise((resolve) => setTimeout(() => resolve('still waiting'), 1000)),
    ]);
    assertEquals([settled, sentry.urls.length, Date.now() - started < 1000], ['resolved', 1, true]);
  }
});

Deno.test('without a usable DSN a run sends nothing', async () => {
  for (const dsn of [undefined, '', 'not a url', 'https://o1.ingest.sentry.io/123', 'https://key@o1.ingest.sentry.io/']) {
    const sentry = recordingFetch(() => Promise.resolve(new Response('{}')));
    const checkIn = cronRun(dsn, 'langfuse-sweep', { fetch: sentry.fetch });
    await checkIn('in_progress');
    await checkIn('ok');
    assertEquals(sentry.urls.length, 0, String(dsn));
  }
});
