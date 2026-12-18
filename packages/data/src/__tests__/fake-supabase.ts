import type { MoniSupabase } from '../supabase';

type Row = Record<string, unknown>;
type Result = { data: Row[] | null; error: { message: string; code?: string } | null; status?: number; count?: number };

/** What a request made offline reports on the phone: the words of Expo's fetch on Android. */
export const OFFLINE_MESSAGE =
  'Error: fetch failed: java.net.UnknownHostException: Unable to resolve host "moni.supabase.co": No address associated with hostname';

/**
 * Postgres behind PostgREST as the store meets it: a response stops at `maxRows` with no error, a
 * table the server lacks answers PGRST205, and offline every request fails as it does on the phone,
 * with status 0 and `OFFLINE_MESSAGE`.
 */

export function fakeSupabase() {
  const server = {
    tables: new Map<string, Row[]>(),
    maxRows: 1000,
    offline: false,
    failOnRequest: null as number | null,
    requests: 0,
    calls: [] as string[],
    userId: 'user-1' as string | null,
    /** When the signed-in account was made; unset, the session's user carries no creation time. */
    userCreatedAt: null as string | null,
    /** `table id` of each row an insert added, and of each an insert refused for a key clash. */
    inserted: [] as string[],
    clashes: [] as string[],
    /** `table.column` a migration the server has not had yet would add. */
    /**
     * How long a request takes to reach the server, by its call (`insert transactions`). Unset, every
     * request lands at once, in the order it was sent; `Infinity` never reaches it.
     */
    latency: null as ((call: string) => number) | null,
    /**
     * How long a request's answer takes to come back once it has landed, by its call. `Infinity` is a
     * request that never gets an answer, as on a connection that died mid-request, until it is aborted.
     */
    answerLag: null as ((call: string) => number) | null,
    /** How long the client takes to read its session from the device's storage. */
    sessionLag: 0,
    /** Set, the session's access token has expired on the server's clock until the client refreshes it. */
    jwtExpired: false,
    /** Set, the server stamps `created_at` and `updated_at` as Postgres's defaults and trigger do. */
    clock: null as (() => string) | null,
    /** The error a request gets instead of landing, by its call (`insert transactions`) and how many of that call went before it. */
    fail: null as ((call: string, nth: number) => (Result['error'] & { status?: number }) | null) | null,
    /** `table.column` to the table its foreign key points at; a write to a missing row is refused. */
    foreignKeys: new Map<string, string>(),
    /** How long a landed write takes to reach the realtime handlers; unset, it reaches them at once. */
    realtimeLag: 0,
    /** Realtime handlers by table; each landed write reaches them as Postgres's change feed would. */
    realtime: new Map<string, ((payload: { eventType: string; new: Row; old: Row }) => void)[]>(),
    /** Set, the realtime socket is down: a landed write reaches no handler, and nothing replays it later. */
    feedDown: false,
    /** Each channel's subscribe callback, which hears `SUBSCRIBED` when it joins and each time it joins again. */
    joins: [] as ((status: string) => void)[],
  };

  const missing = (table: string): Result => ({
    data: null,
    error: { code: 'PGRST205', message: `Could not find the table 'public.${table}' in the schema cache` },
    status: 404,
  });
  const sentCalls = new Map<string, number>();
  const offline: Result = { data: null, error: { message: OFFLINE_MESSAGE }, status: 0 };
  const expiredJwt: Result = { data: null, error: { message: 'JWT expired', code: 'PGRST303' }, status: 401 };
  /** What PostgREST's client answers when a request's abort signal fires before its answer comes. */
  const aborted: Result = { data: null, error: { message: 'AbortError: This operation was aborted', code: '' }, status: 0 };

  function query(table: string, op: string, run: (rows: Row[]) => Row[], inserting?: Row[], columns?: string, patch?: Row, counted = false) {
    const filters: ((row: Row) => boolean)[] = [];
    let orderBy: string | null = null;
    let window: [number, number] | null = null;
    let limit: number | null = null;
    let signal: AbortSignal | undefined;
    const builder = {
      abortSignal: (given: AbortSignal) => {
        signal = given;
        return builder;
      },
      select: () => builder,
      gt: (field: string, value: string) => {
        filters.push((row) => new Date(String(row[field])) > new Date(value));
        return builder;
      },
      eq: (field: string, value: unknown) => {
        filters.push((row) => row[field] === value);
        return builder;
      },
      in: (field: string, values: unknown[]) => {
        filters.push((row) => values.includes(row[field]));
        return builder;
      },
      order: (field: string) => {
        orderBy = field;
        return builder;
      },
      range: (from: number, to: number) => {
        window = [from, to];
        return builder;
      },
      limit: (count: number) => {
        limit = count;
        return builder;
      },
      single: () =>
        new Promise((resolve, reject) =>
          builder.then((result) => resolve({ ...result, data: result.data?.[0] ?? null }), reject),
        ),
      maybeSingle: () => builder.single(),
      then: (resolve: (result: Result) => unknown, reject: (error: unknown) => unknown) => {
        const label = op === 'list' && limit !== null ? 'probe' : op;
        const call = `${label} ${table}${window ? ` ${window.join('-')}` : ''}`;
        server.calls.push(call);
        server.requests += 1;
        const nth = sentCalls.get(call) ?? 0;
        sentCalls.set(call, nth + 1);
        const refused = server.fail?.(call, nth) ?? null;
        const failed = server.offline || server.failOnRequest === server.requests;
        // A request's body leaves the device when it is sent, so a later local change can't alter it.
        const sent = inserting && structuredClone(inserting);
        const land = (): Result =>
          refused
            ? { data: null, error: { message: refused.message, code: refused.code }, status: refused.status }
            : failed
              ? offline
              : server.jwtExpired
                ? expiredJwt
                : arrive(sent);
        const delay = server.latency?.(call) ?? 0;
        const landed =
          delay === Infinity
            ? new Promise<Result>(() => {})
            : delay > 0
              ? new Promise<Result>((done) => setTimeout(() => done(land()), delay))
              : Promise.resolve(land());
        const lag = server.answerLag?.(call) ?? 0;
        const answered =
          lag === Infinity
            ? new Promise<Result>(() => {})
            : lag > 0
              ? landed.then((result) => new Promise<Result>((done) => setTimeout(() => done(result), lag)))
              : landed;
        const cut = new Promise<Result>((done) => {
          if (signal?.aborted) done(aborted);
          signal?.addEventListener('abort', () => done(aborted));
        });
        return Promise.race([answered, cut]).then(resolve, reject);
      },
    };
    function arrive(sent: Row[] | undefined): Result {
      const rows = server.tables.get(table);
      if (!rows) return missing(table);
      const dangling = (row: Row) =>
        [...server.foreignKeys].find(([column, target]) => {
          const [from, field] = column.split('.') as [string, string];
          const value = row[field];
          return from === table && value != null && !server.tables.get(target)?.some((other) => other.id === value);
        });
      const broken = (sent ?? (patch ? [patch] : [])).map(dangling).find(Boolean);
      if (broken) return { data: null, error: { code: '23503', message: `insert or update on table "${table}" violates foreign key constraint "${broken[0].replace('.', '_')}_fkey"` }, status: 409 };
      if (sent && rows.some((row) => sent.some((insert) => insert.id !== undefined && row.id === insert.id))) {
        for (const insert of sent) server.clashes.push(`${table} ${String(insert.id)}`);
        return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' }, status: 409 };
      }
      if (sent) {
        const now = server.clock?.();
        const added = sent.map((insert) => (now ? { ...insert, created_at: now, updated_at: now } : insert));
        for (const insert of added) server.inserted.push(`${table} ${String(insert.id)}`);
        rows.push(...added);
        for (const insert of added) notify(table, 'INSERT', insert);
        return { data: added.map((insert) => ({ ...insert })), error: null };
      }
      const all = run(rows.filter((row) => filters.every((keep) => keep(row))));
      if (op === 'update') for (const changed of all) notify(table, 'UPDATE', changed);
      if (orderBy) {
        const field = orderBy;
        all.sort((a, b) => String(a[field]).localeCompare(String(b[field])));
      }
      const asked = window ? all.slice(window[0], window[1] + 1) : all;
      const data = asked.slice(0, Math.min(server.maxRows, limit ?? Infinity)).map((row) => ({ ...row }));
      return { data, error: null, ...(counted ? { count: all.length } : {}) };
    }
    return builder;
  }

  function notify(table: string, eventType: string, row: Row) {
    const payload = { eventType, new: { ...row }, old: {} };
    const send = () => {
      if (server.feedDown) return;
      for (const handler of server.realtime.get(table) ?? []) handler(payload);
    };
    if (server.realtimeLag > 0) setTimeout(send, server.realtimeLag);
    else send();
  }

  const client = {
    from: (table: string) => ({
      select: (columns?: string, options?: { count?: 'exact' }) =>
        query(table, 'list', (rows) => [...rows], undefined, columns, undefined, options?.count === 'exact'),
      insert: (row: Row | Row[]) => query(table, 'insert', () => [], Array.isArray(row) ? row : [row]),
      update: (patch: Row) => {
        const sent = structuredClone(patch);
        return query(
          table,
          'update',
          (matched) => matched.map((row) => Object.assign(row, sent, server.clock ? { updated_at: server.clock() } : {})),
          undefined,
          undefined,
          sent,
        );
      },
    }),
    channel: () => {
      const channel = {
        on: (_event: string, filter: { table: string }, handler: (payload: { eventType: string; new: Row; old: Row }) => void) => {
          server.calls.push(`subscribe ${filter.table}`);
          server.realtime.set(filter.table, [...(server.realtime.get(filter.table) ?? []), handler]);
          return channel;
        },
        subscribe: (joined?: (status: string) => void) => {
          if (joined) {
            server.joins.push(joined);
            queueMicrotask(() => joined('SUBSCRIBED'));
          }
          return channel;
        },
        unsubscribe: () => {},
      };
      return channel;
    },
    removeChannel: () => {},
    /**
     * `sync_changes` answers every table but the tag ones with its rows changed after `since`, at most
     * 1000 each, as the migration does; anything else answers as `record_onboarding_step` does for an
     * account onboarding never saw.
     */
    rpc: (fn: string, args: Row) => {
      let signal: AbortSignal | undefined;
      const answer = (): { data: Row | null; error: Result['error']; status?: number } => {
        server.calls.push(fn === 'sync_changes' ? `rpc ${fn}` : `rpc ${fn} ${String(args.step)}`);
        server.requests += 1;
        if (server.offline) return { data: null, error: offline.error, status: 0 };
        if (fn !== 'sync_changes') return { data: {}, error: null };
        const since = Date.parse(String(args.since));
        const tables = [...server.tables]
          .filter(([table]) => table !== 'tags' && table !== 'transaction_tags')
          .map(([table, rows]) => [
            table,
            rows
              .filter((row) => Date.parse(String(row.updated_at)) > since)
              .sort((a, b) => Date.parse(String(a.updated_at)) - Date.parse(String(b.updated_at)))
              .slice(0, 1000)
              .map((row) => ({ ...row })),
          ]);
        return { data: Object.fromEntries(tables), error: null, status: 200 };
      };
      // The server reads when the request lands; `latency` (by `rpc <fn>`) holds the answer back after that.
      const call = {
        abortSignal: (given: AbortSignal) => {
          signal = given;
          return call;
        },
        then: (resolve: (result: ReturnType<typeof answer>) => unknown, reject: (error: unknown) => unknown) => {
          const read = answer();
          const lag = server.latency?.(`rpc ${fn}`) ?? 0;
          const answered = lag > 0 ? new Promise<typeof read>((done) => setTimeout(() => done(read), lag)) : Promise.resolve(read);
          const cut = new Promise<typeof read>((done) => {
            const stop = () => done({ data: null, error: aborted.error, status: aborted.status });
            if (signal?.aborted) stop();
            signal?.addEventListener('abort', stop);
          });
          return Promise.race([answered, cut]).then(resolve, reject);
        },
      };
      return call;
    },
    auth: {
      getSession: async () => {
        if (server.sessionLag > 0) await new Promise((resolve) => setTimeout(resolve, server.sessionLag));
        const user = server.userId ? { id: server.userId, ...(server.userCreatedAt ? { created_at: server.userCreatedAt } : {}) } : null;
        return { data: { session: user ? { user } : null } };
      },
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      refreshSession: async () => {
        server.calls.push('refresh session');
        if (server.offline) return { data: { session: null }, error: offline.error };
        server.jwtExpired = false;
        return { data: { session: server.userId ? { user: { id: server.userId } } : null }, error: null };
      },
      signOut: async () => ({ error: null }),
    },
  };

  return { server, supabase: client as unknown as MoniSupabase };
}
