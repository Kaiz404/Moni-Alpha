/** Where the AI gateway's traces live: the same project and keys as `apps/backend/.env`. */
export type Langfuse = {
  baseUrl: string;
  publicKey: string;
  secretKey: string;
  /** The tests pass a Langfuse in memory. */
  fetch?: typeof fetch;
};

/** How many traces Langfuse was asked to delete, and why it stopped short if it did. */
export type TraceDeletion = { requested: number; error?: string };

/** Langfuse from the function's secrets, or null when they are not set. */
export function langfuseFromEnv(): Langfuse | null {
  const publicKey = Deno.env.get('LANGFUSE_PUBLIC_KEY');
  const secretKey = Deno.env.get('LANGFUSE_SECRET_KEY');
  const baseUrl = Deno.env.get('LANGFUSE_BASE_URL');
  if (!publicKey || !secretKey || !baseUrl) return null;
  return { baseUrl, publicKey, secretKey };
}

const PAGE = 1000;

/**
 * Asks Langfuse to delete every trace tagged with `userId`, which takes their observations and scores
 * with them. Langfuse lists traces only through their observations, and only as far back as the plan's
 * data access window. It never throws: it stops at `timeoutMs` or the first failed page and says why.
 */
export async function deleteUserTraces(langfuse: Langfuse, userId: string, timeoutMs = 10_000): Promise<TraceDeletion> {
  // An empty userId filter matches every trace in the project, so it must never reach Langfuse.
  if (!userId.trim()) return { requested: 0, error: 'no user id' };
  const signal = AbortSignal.timeout(timeoutMs);
  const call = async (method: string, path: string, init: { query?: Record<string, string>; body?: unknown } = {}) => {
    const url = new URL(path, langfuse.baseUrl);
    for (const [key, value] of Object.entries(init.query ?? {})) url.searchParams.set(key, value);
    const response = await (langfuse.fetch ?? fetch)(url, {
      method,
      signal,
      headers: {
        Authorization: `Basic ${btoa(`${langfuse.publicKey}:${langfuse.secretKey}`)}`,
        'Content-Type': 'application/json',
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
    if (!response.ok) throw new HttpError(`${method} ${path} answered ${response.status}`);
    return response.json();
  };

  const seen = new Set<string>();
  const failures: string[] = [];
  let requested = 0;
  let cursor: string | undefined;
  try {
    do {
      const query: Record<string, string> = { userId, fields: 'core', limit: String(PAGE) };
      if (cursor) query.cursor = cursor;
      const page: { data: { traceId: string | null }[]; meta: { cursor?: string | null } } = await call(
        'GET',
        '/api/public/v2/observations',
        { query },
      );
      const traceIds = [...new Set(page.data.map((row) => row.traceId))].filter(
        (id): id is string => !!id && !seen.has(id),
      );
      traceIds.forEach((id) => seen.add(id));
      if (traceIds.length > 0) {
        try {
          await call('DELETE', '/api/public/traces', { body: { traceIds } });
          requested += traceIds.length;
        } catch (error) {
          failures.push(describe(error, timeoutMs));
          if (signal.aborted) break;
        }
      }
      cursor = page.meta.cursor ?? undefined;
    } while (cursor);
  } catch (error) {
    failures.push(describe(error, timeoutMs));
  }
  return failures.length > 0 ? { requested, error: failures.join('; ') } : { requested };
}

class HttpError extends Error {}

// The request URL holds the user ID and Deno's network errors quote it, so only our own messages are kept.
function describe(error: unknown, timeoutMs: number): string {
  if (error instanceof HttpError) return error.message;
  if (error instanceof DOMException && error.name === 'TimeoutError') return `timed out after ${timeoutMs} ms`;
  return `request failed (${error instanceof Error ? error.name : 'unknown'})`;
}
