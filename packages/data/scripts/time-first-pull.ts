/**
 * Times a first sign-in's pull against the dev project as the e2e user: each request, and when Home's
 * tables and every table landed. EXTRA_RTT_MS adds latency to each request and MAX_PER_HOST caps the
 * requests out at once, as React Native's OkHttp does on Android (5).
 *
 *   EXTRA_RTT_MS=300 MAX_PER_HOST=5 pnpm --filter @repo/core exec tsx ../data/scripts/time-first-pull.ts [env file]
 */
import { readFileSync } from 'node:fs';
import { observe } from '@legendapp/state';
import { SYNCED_TABLES, type SyncedTable } from '@repo/core';
import { createClient } from '@supabase/supabase-js';

import { memoryPersist } from '../src/persist';
import { createMoniStore } from '../src/store';

const envFile = process.argv[2] ?? `${import.meta.dirname}/../../../apps/mobile/.env.e2e`;
const env = Object.fromEntries(
  readFileSync(envFile, 'utf8')
    .split('\n')
    .filter((line) => /^[A-Z0-9_]+=/.test(line))
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1).trim()]),
);
const extraRtt = Number(process.env.EXTRA_RTT_MS ?? 0);
const perHost = Number(process.env.MAX_PER_HOST ?? Infinity);

let out = 0;
const waiting: (() => void)[] = [];
const t0 = performance.now();
const at = () => Math.round(performance.now() - t0);
const requests: { start: number; end: number; what: string; answer: string }[] = [];

const timedFetch: typeof fetch = async (input, init) => {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
  const what = `${init?.method ?? 'GET'} ${url.pathname.replace('/rest/v1/', '')}${url.searchParams.has('offset') ? ` from ${url.searchParams.get('offset')}` : ''}`;
  if (out >= perHost) await new Promise<void>((resolve) => waiting.push(resolve));
  out += 1;
  const start = at();
  try {
    if (extraRtt) await new Promise((resolve) => setTimeout(resolve, extraRtt));
    const response = await fetch(input, init);
    requests.push({ start, end: at(), what, answer: response.headers.get('content-range') ?? String(response.status) });
    return response;
  } catch (error) {
    requests.push({ start, end: at(), what, answer: (error as Error).name });
    throw error;
  } finally {
    out -= 1;
    waiting.shift()?.();
  }
};

const supabase = createClient(env.EXPO_PUBLIC_SUPABASE_URL!, env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: timedFetch },
});
const signIn = await supabase.auth.signInWithPassword({ email: env.E2E_EMAIL!, password: env.E2E_PASSWORD! });
if (signIn.error) throw new Error(`sign-in failed: ${signIn.error.message}`);
requests.length = 0;

const store = createMoniStore({ supabase: supabase as never, persist: memoryPersist(), uuid: () => crypto.randomUUID(), platform: 'web' });
store.all.forEach((obs$) => observe(() => obs$.get()));

const landedAt: Partial<Record<SyncedTable, number>> = {};
const start = at();
void store.startSync({ fullReset: true });
for (const table of SYNCED_TABLES) void store.whenPulled([table]).then(() => (landedAt[table] = at() - start));
await store.whenPulled(['wallets', 'transactions']);
const home = at() - start;
await store.whenPulled(SYNCED_TABLES);
const everything = at() - start;

console.log(`extra RTT ${extraRtt} ms, at most ${perHost} requests out at once`);
for (const r of requests) console.log(`${String(r.start - start).padStart(6)} to ${String(r.end - start).padStart(6)} ms  ${r.what}  ${r.answer}`);
for (const table of SYNCED_TABLES) console.log(`${table.padEnd(22)} landed ${String(landedAt[table]).padStart(6)} ms`);
console.log(`${requests.length} requests; Home's tables landed at ${home} ms, every table at ${everything} ms`);
process.exit(0);
