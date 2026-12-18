#!/usr/bin/env node
// Who is spending the Supabase project's requests: requests a day for the last 7 days, then the last
// 24 hours by client and path. `--check` exits 1 when the last finished day passed the limit
// (USAGE_DAILY_LIMIT, default 50000), which is how the scheduled workflow raises the alarm.
// Token: SUPABASE_ACCESS_TOKEN, else the CLI's ~/.supabase/access-token. Project: SUPABASE_PROJECT_REF,
// else the linked one in supabase/.temp/project-ref.
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const root = new URL('../..', import.meta.url).pathname;
const read = (path) => (existsSync(path) ? readFileSync(path, 'utf8').trim() : '');
const token = process.env.SUPABASE_ACCESS_TOKEN || read(join(homedir(), '.supabase/access-token'));
const ref = process.env.SUPABASE_PROJECT_REF || read(join(root, 'supabase/.temp/project-ref')) || 'yucjcjquwpwkgowzthhn';
const limit = Number(process.env.USAGE_DAILY_LIMIT || 50_000);
const check = process.argv.includes('--check');
if (!token) {
  console.error('supabase-usage: no token (set SUPABASE_ACCESS_TOKEN or run supabase login)');
  process.exit(2);
}

async function api(path, params = {}) {
  const url = new URL(`https://api.supabase.com/v1/projects/${ref}/analytics/endpoints/${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const body = await response.json();
  if (!response.ok || body.error) throw new Error(`${path}: ${response.status} ${JSON.stringify(body.error ?? body.message ?? body)}`);
  return body.result ?? [];
}

/** A user agent cut to what tells the clients apart. */
function client(agent = '') {
  if (agent.startsWith('okhttp')) return 'phone (okhttp)';
  if (agent.includes('HeadlessChrome')) return 'web-verify (headless Chrome)';
  if (/Firefox|Chrome|Safari/.test(agent)) return 'browser';
  if (agent.startsWith('Go-http-client')) return 'Go backend';
  if (agent.startsWith('node') || agent.startsWith('undici')) return 'node script';
  if (agent.includes('Deno')) return 'Edge Function';
  return agent.split(' ')[0] || '(none)';
}

const days = await api('usage.api-counts', { interval: '7day' });
console.log(`project ${ref}: requests a day`);
console.log('day         total     rest  realtime   auth  storage');
const totals = days.map((day) => {
  const total = day.total_rest_requests + day.total_realtime_requests + day.total_auth_requests + day.total_storage_requests;
  console.log(
    `${day.timestamp.slice(0, 10)} ${String(total).padStart(8)} ${String(day.total_rest_requests).padStart(8)} ${String(day.total_realtime_requests).padStart(9)} ${String(day.total_auth_requests).padStart(6)} ${String(day.total_storage_requests).padStart(8)}`,
  );
  return { day: day.timestamp.slice(0, 10), total };
});

const end = new Date();
const start = new Date(end.getTime() - 23 * 60 * 60 * 1000);
const rows = await api('logs', {
  sql: "select log_attributes['request.headers.user_agent'] agent, replaceRegexpAll(log_attributes['request.path'], '[0-9a-f-]{36}', ':id') path, count() n from logs where source = 'edge_logs' group by agent, path order by n desc limit 200",
  iso_timestamp_start: start.toISOString(),
  iso_timestamp_end: end.toISOString(),
});
const byClient = new Map();
for (const row of rows) {
  const name = client(row.agent);
  const paths = byClient.get(name) ?? new Map();
  paths.set(row.path, (paths.get(row.path) ?? 0) + row.n);
  byClient.set(name, paths);
}
const sum = (paths) => [...paths.values()].reduce((a, b) => a + b, 0);
console.log('\nlast 24 h by client (top paths)');
for (const [name, paths] of [...byClient].sort((a, b) => sum(b[1]) - sum(a[1]))) {
  const top = [...paths].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([path, n]) => `${path} ${n}`);
  console.log(`${String(sum(paths)).padStart(7)}  ${name}: ${top.join(', ')}`);
}

const today = end.toISOString().slice(0, 10);
const over = totals.filter(({ day }) => day !== today).slice(-1).filter(({ total }) => total > limit);
if (check) {
  if (over.length) {
    console.log(`\nsupabase-usage OVER: ${over.map(({ day, total }) => `${day} ${total}`).join(', ')} (limit ${limit} a day)`);
    process.exit(1);
  }
  console.log(`\nsupabase-usage ok: the last finished day stayed under ${limit}`);
}
