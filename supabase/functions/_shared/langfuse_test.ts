import { assertEquals } from 'jsr:@std/assert@1';

import { deleteUserTraces, type Langfuse } from './langfuse.ts';

type Observation = { traceId: string; userId: string };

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
      const user = url.searchParams.get('userId');
      const offset = Number(url.searchParams.get('cursor') ?? 0);
      const matching = observations.filter((row) => row.userId === user);
      if (offset === 0 && matching.length > 0 && !url.searchParams.has('cursor')) {
        return respond({ data: [], meta: { cursor: '0' } });
      }
      const data = matching.slice(offset, offset + pageSize).map((row) => ({ traceId: row.traceId }));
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
  return { langfuse, requests, traces: () => [...new Set(rows.map((row) => `${row.userId}:${row.traceId}`))].sort() };
}

/** Two observations per trace, like a trace span with one generation. */
const traces = (userId: string, ids: string[]) =>
  ids.flatMap((traceId) => [{ traceId, userId }, { traceId, userId }]);

Deno.test("deleting a user's traces follows every page and leaves other users' traces", async () => {
  const { langfuse, requests, traces: left } = memoryLangfuse([
    ...traces('u1', ['t1', 't2', 't3', 't4', 't5']),
    ...traces('u2', ['t9']),
  ]);
  assertEquals(await deleteUserTraces(langfuse, 'u1'), { requested: 5 });
  assertEquals(left(), ['u2:t9']);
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
  assertEquals(left(), ['u1:t1', 'u1:t2']);
});

Deno.test('a failed page stops the listing and keeps what was already deleted', async () => {
  const { langfuse, traces: left } = memoryLangfuse(traces('u1', ['t1', 't2', 't3', 't4']), { failList: 3 });
  assertEquals(await deleteUserTraces(langfuse, 'u1'), {
    requested: 2,
    error: 'GET /api/public/v2/observations answered 429',
  });
  assertEquals(left(), ['u1:t3', 'u1:t4']);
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
