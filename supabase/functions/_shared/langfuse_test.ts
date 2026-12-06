import { assertEquals } from 'jsr:@std/assert@1';

import { deleteOldUserTraces, deleteUserTraces, type Langfuse } from './langfuse.ts';

type Observation = { traceId: string; userId: string | null; environment?: string; startTime?: string };

const NOW = new Date('2026-12-30T00:00:00Z');
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();

/**
 * Langfuse in memory: lists observations a few rows a page, as the v2 API may, with an empty page
 * that still carries a cursor. Deletion is asynchronous in Langfuse, so listing keeps showing deleted
 * traces while `traces()` reports what is left.
 */
function memoryLangfuse(observations: Observation[], { pageSize = 3, failDeletes = new Set<number>(), failList = 0 } = {}) {
  let rows = [...observations];
  let deletes = 0;
  const requests: Request[] = [];
  const fetch = (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init);
    requests.push(request.clone());
    const url = new URL(request.url);
    const respond = (body: unknown, status = 200) => Promise.resolve(Response.json(body, { status }));
    if (request.method === 'GET' && url.pathname === '/api/public/v2/observations') {
      if (failList > 0 && requests.filter((r) => r.method === 'GET').length === failList) return respond({}, 429);
      const params = url.searchParams;
      const offset = Number(params.get('cursor') ?? 0);
      const matching = observations.filter(
        (row) =>
          (!params.has('userId') || row.userId === params.get('userId')) &&
          (!params.has('environment') || (row.environment ?? 'production') === params.get('environment')) &&
          (!params.has('toStartTime') || (row.startTime ?? NOW.toISOString()) < params.get('toStartTime')!),
      );
      if (offset === 0 && matching.length > 0 && !params.has('cursor')) {
        return respond({ data: [], meta: { cursor: '0' } });
      }
      const data = matching
        .slice(offset, offset + pageSize)
        .map((row) => ({ traceId: row.traceId, userId: row.userId, environment: row.environment ?? 'production' }));
      const next = offset + pageSize < matching.length ? String(offset + pageSize) : undefined;
      return respond({ data, meta: next ? { cursor: next } : {} });
    }
    if (request.method === 'DELETE' && url.pathname === '/api/public/traces') {
      deletes += 1;
      if (failDeletes.has(deletes)) return respond({ message: 'busy' }, 500);
      return request.json().then(({ traceIds }: { traceIds: string[] }) => {
        rows = rows.filter((row) => !traceIds.includes(row.traceId));
        return respond({ message: 'Traces deleted' });
      });
    }
    return respond({}, 404);
  };
  const langfuse: Langfuse = { baseUrl: 'https://jp.cloud.langfuse.com', publicKey: 'pk', secretKey: 'sk', fetch };
  return { langfuse, requests, traces: () => [...new Set(rows.map((row) => row.traceId))].sort() };
}

/** Two observations per trace, like a trace span with one generation. */
const traces = (userId: string | null, ids: string[], extra: Partial<Observation> = {}) =>
  ids.flatMap((traceId) => [{ traceId, userId, ...extra }, { traceId, userId, ...extra }]);

Deno.test("deleting a user's traces follows every page and leaves other users' traces", async () => {
  const { langfuse, requests, traces: left } = memoryLangfuse([
    ...traces('u1', ['t1', 't2', 't3', 't4', 't5']),
    ...traces('u2', ['t9']),
  ]);
  assertEquals(await deleteUserTraces(langfuse, 'u1'), { requested: 5 });
  assertEquals(left(), ['t9']);
  const deleted = await Promise.all(
    requests.filter((r) => r.method === 'DELETE').map(async (r) => (await r.json()).traceIds),
  );
  assertEquals(deleted.flat().sort(), ['t1', 't2', 't3', 't4', 't5']);
  assertEquals(requests[0].headers.get('Authorization'), `Basic ${btoa('pk:sk')}`);
});

Deno.test('an empty user id never reaches Langfuse', async () => {
  const { langfuse, requests } = memoryLangfuse(traces('u2', ['t9']));
  assertEquals(await deleteUserTraces(langfuse, ' '), { requested: 0, error: 'no user id' });
  assertEquals(requests.length, 0);
});

Deno.test('a user with no traces asks Langfuse to delete nothing', async () => {
  const { langfuse, requests } = memoryLangfuse(traces('u2', ['t9']));
  assertEquals(await deleteUserTraces(langfuse, 'u1'), { requested: 0 });
  assertEquals(requests.map((r) => r.method), ['GET']);
});

Deno.test('a failed delete is reported and the remaining pages are still deleted', async () => {
  const { langfuse, traces: left } = memoryLangfuse(traces('u1', ['t1', 't2', 't3', 't4']), {
    failDeletes: new Set([1]),
  });
  assertEquals(await deleteUserTraces(langfuse, 'u1'), {
    requested: 2,
    error: 'DELETE /api/public/traces answered 500',
  });
  assertEquals(left(), ['t1', 't2']);
});

Deno.test('a failed page stops the listing and keeps what was already deleted', async () => {
  const { langfuse, traces: left } = memoryLangfuse(traces('u1', ['t1', 't2', 't3', 't4']), { failList: 3 });
  assertEquals(await deleteUserTraces(langfuse, 'u1'), {
    requested: 2,
    error: 'GET /api/public/v2/observations answered 429',
  });
  assertEquals(left(), ['t3', 't4']);
});

Deno.test('a Langfuse that never answers gives up at the timeout', async () => {
  const hanging: Langfuse = {
    baseUrl: 'https://jp.cloud.langfuse.com',
    publicKey: 'pk',
    secretKey: 'sk',
    fetch: (_input, init) =>
      new Promise((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal?.reason))),
  };
  const started = Date.now();
  assertEquals(await deleteUserTraces(hanging, 'u1', 50), { requested: 0, error: 'timed out after 50 ms' });
  assertEquals(
    await deleteOldUserTraces(hanging, { environment: 'production', olderThanDays: 25 }, 50),
    { requested: 0, error: 'timed out after 50 ms' },
  );
  assertEquals(Date.now() - started < 1000, true);
});

Deno.test('a network error is reported without the user ID its URL carries', async () => {
  const offline: Langfuse = {
    baseUrl: 'https://jp.cloud.langfuse.com',
    publicKey: 'pk',
    secretKey: 'sk',
    fetch: (input) => Promise.reject(new TypeError(`error sending request for url (${input})`)),
  };
  assertEquals(await deleteUserTraces(offline, 'user-123'), { requested: 0, error: 'request failed (TypeError)' });
});

/** What this project holds: app traces in production, eval traces under the runner's user ID, experiment roots with none. */
const project = [
  ...traces('u1', ['old-1', 'old-2', 'old-3', 'old-4'], { startTime: daysAgo(27) }),
  ...traces('u2', ['old-5'], { startTime: daysAgo(25.5) }),
  ...traces('u1', ['recent-1'], { startTime: daysAgo(24) }),
  ...traces('u2', ['recent-2'], { startTime: daysAgo(1) }),
  ...traces('eval-runner', ['eval-1', 'eval-2'], { environment: 'eval', startTime: daysAgo(28) }),
  ...traces(null, ['eval-1', 'eval-2'], { environment: 'sdk-experiment', startTime: daysAgo(28) }),
  ...traces(null, ['no-user-1'], { startTime: daysAgo(28) }),
];

Deno.test('the sweep deletes only production traces with a user ID older than the cutoff, across pages', async () => {
  const { langfuse, requests, traces: left } = memoryLangfuse(project);
  assertEquals(await deleteOldUserTraces(langfuse, { environment: 'production', olderThanDays: 25, now: NOW }), {
    requested: 5,
  });
  assertEquals(left(), ['eval-1', 'eval-2', 'no-user-1', 'recent-1', 'recent-2']);
  const listing = new URL(requests[0].url).searchParams;
  assertEquals(listing.get('environment'), 'production');
  assertEquals(listing.get('toStartTime'), '2026-12-05T00:00:00.000Z');
  assertEquals(listing.has('userId'), false);
});

Deno.test('a second sweep while Langfuse is still deleting asks again and changes nothing else', async () => {
  const { langfuse, traces: left } = memoryLangfuse(project);
  const sweep = () => deleteOldUserTraces(langfuse, { environment: 'production', olderThanDays: 25, now: NOW });
  await sweep();
  assertEquals(await sweep(), { requested: 5 });
  assertEquals(left(), ['eval-1', 'eval-2', 'no-user-1', 'recent-1', 'recent-2']);
});

Deno.test('a sweep with no environment or a cutoff under a day never reaches Langfuse', async () => {
  const { langfuse, requests } = memoryLangfuse(project);
  const sweep = (environment: string, olderThanDays: number) =>
    deleteOldUserTraces(langfuse, { environment, olderThanDays, now: NOW });
  assertEquals(await sweep(' ', 25), { requested: 0, error: 'no environment' });
  assertEquals(await sweep('production', 0), { requested: 0, error: 'cutoff under a day old' });
  assertEquals(await sweep('production', Number.NaN), { requested: 0, error: 'cutoff under a day old' });
  assertEquals(await sweep('production', -25), { requested: 0, error: 'cutoff under a day old' });
  assertEquals(requests.length, 0);
});
