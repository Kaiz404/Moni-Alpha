import { observe } from '@legendapp/state';
import { describe, expect, it } from 'vitest';

import { memoryPersist } from '../persist';
import { createMoniStore } from '../store';
import { fakeSupabase } from './fake-supabase';

const TABLES = [
  'wallets', 'transactions', 'categories', 'tags', 'transaction_tags', 'category_budgets', 'debts', 'debt_activities',
  'proposed_transactions', 'recurring_overrides', 'auto_add_rules', 'merchant_aliases', 'user_category_prefs', 'splits',
];

const alias = (id: string, display_name: string, updated_at: string) => ({
  id,
  user_id: 'user-1',
  raw_key: id,
  display_name,
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at,
  deleted: false,
});

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function signedInStore() {
  const { server, supabase } = fakeSupabase();
  for (const table of TABLES) server.tables.set(table, []);
  server.tables.set('merchant_aliases', [alias('grab', 'Grab', '2026-12-18T01:00:00.000Z')]);
  const store = createMoniStore({ supabase, persist: memoryPersist(), uuid: () => 'generated-id', platform: 'android' });
  store.all.forEach((obs$) => observe(() => obs$.get()));
  store.authReady$.set(true);
  await store.enableStoreSync({ fullReset: true });
  await wait(100);
  return { server, store };
}

/** What another device writes while this one's socket is down: the server holds it, the feed never says. */
function changeWhileDown(server: ReturnType<typeof fakeSupabase>['server']) {
  server.feedDown = true;
  const aliases = server.tables.get('merchant_aliases')!;
  aliases[0] = { ...aliases[0], display_name: 'Grab Food', updated_at: '2026-12-18T02:00:00.000Z' };
  aliases.push(alias('tng', 'Touch n Go', '2026-12-18T02:00:01.000Z'));
}

function rejoin(server: ReturnType<typeof fakeSupabase>['server']) {
  server.feedDown = false;
  for (const joined of server.joins) joined('SUBSCRIBED');
}

const names = (store: Awaited<ReturnType<typeof signedInStore>>['store']) =>
  Object.values(store.merchantAliases$.peek() ?? {})
    .map((row) => row.display_name)
    .sort();
const catchUps = (server: ReturnType<typeof fakeSupabase>['server']) => server.calls.filter((call) => call === 'rpc sync_changes').length;

describe('a realtime feed that joins again', () => {
  it('brings the rows changed while it was down, in one request for every table', async () => {
    const { server, store } = await signedInStore();
    expect(names(store)).toEqual(['Grab']);

    changeWhileDown(server);
    rejoin(server);
    await wait(1_300);

    expect(names(store)).toEqual(['Grab Food', 'Touch n Go']);
    expect(catchUps(server)).toBe(1);
  });

  it('still brings them when a newer change reaches the feed before the catch-up asks', async () => {
    const { server, store } = await signedInStore();
    changeWhileDown(server);
    rejoin(server);
    const later = alias('kfc', 'KFC', '2026-12-18T05:00:00.000Z');
    server.tables.get('merchant_aliases')!.push(later);
    for (const handler of server.realtime.get('merchant_aliases') ?? []) handler({ eventType: 'INSERT', new: { ...later }, old: {} });
    await wait(1_300);

    expect(names(store)).toEqual(['Grab Food', 'KFC', 'Touch n Go']);
  });

  it('never brings back a row the feed deleted while the catch-up was out', async () => {
    const { server, store } = await signedInStore();
    changeWhileDown(server);
    server.latency = (call) => (call === 'rpc sync_changes' ? 300 : 0);
    rejoin(server);
    await wait(1_100);
    const aliases = server.tables.get('merchant_aliases')!;
    const deleted = { ...aliases[1]!, deleted: true, updated_at: '2026-12-18T04:00:00.000Z' };
    aliases[1] = deleted;
    for (const handler of server.realtime.get('merchant_aliases') ?? []) handler({ eventType: 'UPDATE', new: { ...deleted }, old: {} });
    await wait(600);

    expect(names(store)).toEqual(['Grab Food']);
  });

  it('sends the catch-up again when the app comes back while one is out', async () => {
    const { server, store } = await signedInStore();
    changeWhileDown(server);
    server.latency = (call) => (call === 'rpc sync_changes' ? 500 : 0);
    rejoin(server);
    await wait(1_200);
    store.wake();
    await wait(2_000);

    expect(names(store)).toEqual(['Grab Food', 'Touch n Go']);
    expect(catchUps(server)).toBe(2);
  });

  it('asks nothing when it first joins', async () => {
    const { server } = await signedInStore();
    await wait(1_300);
    expect(catchUps(server)).toBe(0);
  });

  it('sends a catch-up that got no answer again when the app or network is back', async () => {
    const { server, store } = await signedInStore();
    changeWhileDown(server);
    server.offline = true;
    rejoin(server);
    await wait(1_300);
    expect(names(store)).toEqual(['Grab']);

    server.offline = false;
    store.wake();
    await wait(1_300);

    expect(names(store)).toEqual(['Grab Food', 'Touch n Go']);
    expect(catchUps(server)).toBe(2);
  });

  it('pulls a table in full when more rows changed than one catch-up answers', async () => {
    const { server, store } = await signedInStore();
    server.feedDown = true;
    const many = Array.from({ length: 1_000 }, (_, n) => alias(`bulk-${n}`, `Bulk ${n}`, '2026-12-18T03:00:00.000Z'));
    server.tables.get('merchant_aliases')!.push(...many, alias('last', 'Last', '2026-12-18T03:00:01.000Z'));
    server.calls.length = 0;
    rejoin(server);
    await wait(1_500);

    expect(server.calls.filter((call) => call.startsWith('list merchant_aliases')).length).toBeGreaterThan(0);
    expect(Object.keys(store.merchantAliases$.peek() ?? {}).length).toBe(1_002);
  });
});
