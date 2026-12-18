import type { SyncedTable } from '@repo/core';
import { legacyColor } from '@repo/types';
import type { SupabaseClient } from '@supabase/supabase-js';

import { gotNoAnswer, wasRefused, type MoniSupabase } from './supabase';
import { deadline } from './timing';

export type Row = Record<string, unknown>;

/** A refusal stays one; anything else is worth trying again, after a fresh session when `reauth` is set. */
export type Failure = { ok: false; message: string; retryable: boolean; reauth?: true };
export type RowResult = { ok: true; row: Row | undefined } | Failure;
export type ListResult = { ok: true; rows: Row[] } | Failure;
export type ChangesResult = { ok: true; tables: Partial<Record<SyncedTable, Row[]>> } | Failure;

const PULL_PAGE = 1000;
/** The most rows `sync_changes` answers for one table; a table that fills it may hold more. */
export const CHANGES_CAP = 1000;
/** How long a page of a pull waits for its answer before it counts as lost. */
const PAGE_TIMEOUT = 60_000;

const COLOURED: ReadonlySet<SyncedTable> = new Set(['categories', 'wallets']);

/**
 * Postgres and PostgREST codes for a failure that passes: a statement timeout, a serialization or
 * deadlock abort, an expired session, and a row this one points at that is not there yet (its insert
 * is still being retried).
 */
const PASSING_CODES: ReadonlySet<string> = new Set(['57014', '40001', '40P01', 'PGRST301', 'PGRST303', '23503']);

type SupabaseError = { message: string; code?: string };

/**
 * A write queued offline before the palette change still carries an old hex, which the colour
 * constraint would refuse, so creates and updates send today's colour.
 */
function withCurrentColor(table: SyncedTable, row: Row): Row {
  if (!COLOURED.has(table) || !('color' in row)) return row;
  return { ...row, color: legacyColor(row.color as string | null | undefined) };
}

const withSignal = <Query extends { abortSignal: (signal: AbortSignal) => Query }>(query: Query, signal?: AbortSignal) =>
  signal ? query.abortSignal(signal) : query;

/**
 * Reads and writes synced rows of any table by name. The row shape belongs to the caller (the
 * store's tables, a write plan), so the gateway talks to an untyped view of the client.
 */
export function createRowGateway(client: MoniSupabase) {
  const supabase = client as unknown as SupabaseClient;

  /**
   * A write is worth trying again unless Supabase refused it for a reason that stays (row-level
   * security, a check, a table it lacks). A pull the server failed is shown at once, with Try again;
   * only a lost one retries on its own. A 401 always passes, whatever code it carries: the server's
   * clock has the session expired, or the request went out without one, and a fresh session mends both.
   */
  function failure(kind: 'read' | 'write', error: SupabaseError, status?: number): Failure {
    if (status === 401) return { ok: false, message: error.message, retryable: true, reauth: true };
    const passing = kind === 'read' ? gotNoAnswer(status) : !wasRefused(status, error.code) || PASSING_CODES.has(error.code ?? '');
    return { ok: false, message: error.message, retryable: passing };
  }

  return {
    /**
     * A pull never brings a soft-deleted row to a device, so a restore can create a row whose id the
     * server still holds. Insert as usual; on the key clash, bring a soft-deleted row back, or adopt
     * the row already live, which a create must never overwrite.
     */
    async createOrRevive(table: SyncedTable, input: Row, signal?: AbortSignal): Promise<RowResult> {
      const row = withCurrentColor(table, input);
      const inserted = await withSignal(supabase.from(table).insert(row).select(), signal);
      if (inserted.error?.code !== '23505') {
        return inserted.error ? failure('write', inserted.error, inserted.status) : { ok: true, row: inserted.data?.[0] };
      }
      const id = row.id as string;
      const revived = await withSignal(supabase.from(table).update(row).eq('id', id).eq('deleted', true).select(), signal);
      if (revived.error) return failure('write', revived.error, revived.status);
      if (revived.data?.length) return { ok: true, row: revived.data[0] };
      const live = await withSignal(supabase.from(table).select().eq('id', id), signal);
      if (live.error) return failure('write', live.error, live.status);
      // Nothing under this id means another unique key clashed, which is a real failure.
      if (!live.data?.length) return failure('write', inserted.error, inserted.status);
      // The same row queued again before its insert returned (an Undo a second after Add marks it
      // deleted): a newer version wins. A create with no time or an older one, such as a re-queued
      // row from an old app version, never overwrites the server.
      const current = live.data[0] as Row;
      const at = (value: unknown) => (typeof value === 'string' ? Date.parse(value) : Number.NaN);
      const newer = !Number.isNaN(at(row.updated_at)) && (Number.isNaN(at(current.updated_at)) || at(row.updated_at) > at(current.updated_at));
      if (!newer) return { ok: true, row: current };
      const updated = await withSignal(supabase.from(table).update(row).eq('id', id).select(), signal);
      return updated.error ? failure('write', updated.error, updated.status) : { ok: true, row: updated.data?.[0] ?? current };
    },

    async update(table: SyncedTable, input: Row, signal?: AbortSignal): Promise<RowResult> {
      const updated = await withSignal(
        supabase
          .from(table)
          .update(withCurrentColor(table, input))
          .eq('id', input.id as string)
          .select(),
        signal,
      );
      return updated.error ? failure('write', updated.error, updated.status) : { ok: true, row: updated.data?.[0] };
    },

    /** Every synced table's rows the server changed after `since`, in one request; see `sync_changes`. */
    async changesSince(since: string, cut?: AbortSignal): Promise<ChangesResult> {
      const request = deadline(PAGE_TIMEOUT, cut);
      const { data, error, status } = await supabase.rpc('sync_changes', { since }).abortSignal(request.signal);
      request.done();
      if (error) return failure('read', error, status);
      return { ok: true, tables: (data ?? {}) as Partial<Record<SyncedTable, Row[]>> };
    },

    /**
     * PostgREST cuts a response at the server's `max_rows` and reports no error, so one request
     * leaves a larger table short. Pages run in id order, which an edit never changes, so no row
     * moves between pages. A page shorter than asked may just mean the server's cap is lower than
     * the page size, so the pull ends once it holds as many rows as the server counted, or on an
     * empty page when no count came. A page with no answer in time, or still out when `cut` fires,
     * ends the pull as a lost request.
     */
    async list(table: SyncedTable, changedSince?: number, cut?: AbortSignal): Promise<ListResult> {
      const rows: Row[] = [];
      while (true) {
        const all = supabase.from(table).select('*', { count: 'exact' });
        const query = changedSince ? all.gt('updated_at', new Date(changedSince).toISOString()) : all;
        const request = deadline(PAGE_TIMEOUT, cut);
        const page = await query
          .order('id')
          .range(rows.length, rows.length + PULL_PAGE - 1)
          .abortSignal(request.signal);
        request.done();
        if (page.error) return failure('read', page.error, page.status);
        if (!page.data.length) return { ok: true, rows };
        rows.push(...page.data);
        if (page.count !== null && rows.length >= page.count) return { ok: true, rows };
      }
    },
  };
}
