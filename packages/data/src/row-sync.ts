import { observable } from '@legendapp/state';

import type { Row, RowResult } from './gateway';
import { deadline, sleep } from './timing';

/** This device's writes to one row: the last one queued, how many are still out, the server's stamp on the last that landed. */
type RowWrites = { tail: Promise<unknown>; out: number; landedAt: number };
/** A row being created, numbered by when it was handed over. It settles once the create lands or is refused. */
type Create = { order: number; settled: Promise<void>; settle: () => void };
type Attempt = (signal: AbortSignal) => Promise<RowResult>;

/** How long a write waits for its answer before it counts as lost. */
const WRITE_TIMEOUT = 30_000;
const FIRST_WAIT = 1_000;
const LONGEST_WAIT = 5 * 60_000;
const SIGNED_OUT: RowResult = { ok: false, message: 'Signed out', retryable: false };

/**
 * One local change reaches sync as a write per table, each a few promise steps after the last, and in
 * no set order. A timer runs after them all, so by then every write of the change has been handed over.
 */
const afterHandOver = () => new Promise((resolve) => setTimeout(resolve, 0));

function stamp(value: unknown): number {
  const at = typeof value === 'string' ? Date.parse(value) : Number.NaN;
  return Number.isNaN(at) ? -Infinity : at;
}

export type RowSyncOptions = {
  /** Changes when the signed-in account does. A write handed over under one account is never sent under the next. */
  account: () => number;
  /** Asks for a fresh session after a 401, before the next attempt. */
  reauth: () => void;
};

/**
 * Owns this device's writes to each row, from hand-over until Supabase takes or refuses them.
 *
 * Sync can have several writes to one row out at once (a change, then its Undo a second later), and
 * the change feed echoes each one back after it lands. Writes to a row go out one at a time, in the
 * order they were made, so the server ends on the last. A write that points at a row still being
 * created (an Approve's capture and its new ledger row) waits for that create, or the foreign key
 * refuses it. An echo is set against the server's own `updated_at` on this device's last landed
 * write, never the device's clock, which can be far off.
 *
 * A write is tried until it lands or is refused. Legend-State's own retry can't be cut short, and
 * after a few minutes offline its next attempt is minutes away, so the wait is here, where `wake` ends
 * it. A row whose write failed is `waiting` until one lands, or `refused` when Supabase turned it
 * down: Legend-State keeps that write pending and sends it again on the next start, so the row stays
 * counted until a later write to it lands.
 */
export function createRowSync({ account, reauth }: RowSyncOptions) {
  const rows = new Map<string, RowWrites>();
  const creates = new Map<string, Create>();
  const unsent = new Map<string, 'waiting' | 'refused'>();
  const writes$ = observable({ waiting: 0, refused: 0 });
  const refusedListeners = new Set<() => void>();
  const landed: { table: string; id: string }[] = [];
  let handedOver = 0;
  let waker = new AbortController();

  const keyOf = (table: string, id: unknown) => `${table}/${String(id)}`;

  function mark(key: string, state: 'waiting' | 'refused' | 'landed'): void {
    if (state === 'landed') unsent.delete(key);
    else unsent.set(key, state);
    const refused = [...unsent.values()].filter((held) => held === 'refused').length;
    writes$.set({ waiting: unsent.size - refused, refused });
  }

  /** Drops every request still out, a pull's included, and ends every wait, so each write goes again now. */
  function wake(): void {
    const woken = waker;
    waker = new AbortController();
    woken.abort();
  }

  async function untilSettled(key: string, from: number, attempt: Attempt): Promise<RowResult> {
    for (let tries = 0; ; tries += 1) {
      if (from !== account()) return SIGNED_OUT;
      const { signal: woken } = waker;
      const request = deadline(WRITE_TIMEOUT, woken);
      const result = await attempt(request.signal).finally(request.done);
      if (from !== account()) return SIGNED_OUT;
      if (result.ok || !result.retryable) {
        mark(key, result.ok ? 'landed' : 'refused');
        if (!result.ok) refusedListeners.forEach((refused) => refused());
        return result;
      }
      mark(key, 'waiting');
      if (result.reauth) reauth();
      await sleep(Math.min(FIRST_WAIT * 2 ** tries, LONGEST_WAIT), woken);
    }
  }

  /**
   * The creates a row's values point at. A create waits only for creates handed over before it, so
   * two new rows that point at each other (a restored transfer pair) can't wait on each other.
   */
  function pointedAt(version: Row, before: number): Promise<unknown>[] {
    return Object.values(version).flatMap((value) => {
      const create = typeof value === 'string' && value !== version.id ? creates.get(value) : undefined;
      return create && create.order < before ? [create.settled] : [];
    });
  }

  function startCreate(id: string): Create {
    let settle = () => {};
    const settled = new Promise<void>((resolve) => (settle = resolve));
    const create = { order: (handedOver += 1), settled, settle };
    creates.set(id, create);
    return create;
  }

  function send(table: string, version: Row, kind: 'create' | 'update', attempt: Attempt): Promise<RowResult> {
    const id = String(version.id);
    const key = keyOf(table, id);
    const from = account();
    const create = kind === 'create' ? (creates.get(id) ?? startCreate(id)) : undefined;
    const order = create?.order ?? (handedOver += 1);
    const row = rows.get(key) ?? { tail: Promise.resolve(), out: 0, landedAt: -Infinity };
    rows.set(key, row);
    row.out += 1;
    const sent = row.tail
      .then(afterHandOver)
      .then(() => Promise.all(pointedAt(version, create ? order : Infinity)))
      .then(() => untilSettled(key, from, attempt))
      .then((result) => {
        if (result.ok) {
          row.landedAt = Math.max(row.landedAt, stamp(result.row?.updated_at));
          landed.push({ table, id });
        }
        if (create) {
          if (creates.get(id) === create) creates.delete(id);
          create.settle();
        }
        return result;
      })
      .finally(() => {
        row.out -= 1;
      });
    row.tail = sent.catch(() => undefined);
    return sent;
  }

  /**
   * Whether the change feed's version of a row is newer than the one the device holds. For a row this
   * device wrote, the server's answer is the measure: while a write is out its answer brings the row
   * back, and a version no newer than the last answer is that write's echo.
   */
  function isNewer(table: string, version: Row, held: Row | undefined): boolean {
    const key = keyOf(table, version.id);
    const row = rows.get(key);
    if (!row) return !held || stamp(version.updated_at) > stamp(held.updated_at ?? held.created_at);
    if (row.out > 0) return false;
    const at = stamp(version.updated_at);
    // Once the last write's own echo is in, the row is back to the plain rule.
    if (at >= row.landedAt) rows.delete(key);
    return at > row.landedAt;
  }

  return {
    send,
    isNewer,
    wake,
    /** How many rows hold a write still being tried after failing, and how many hold one Supabase refused. */
    writes$,
    /** Fires when `wake` next runs, for a pull to drop its request on. */
    woken: () => waker.signal,
    /** Calls `listener` each time Supabase refuses a write. */
    onRefused(listener: () => void): () => void {
      refusedListeners.add(listener);
      return () => void refusedListeners.delete(listener);
    },
    /** A mark to hand `landedSince` later. */
    seq: () => landed.length,
    /** The ids of `table` whose write landed since `seq` was read. */
    landedSince: (table: string, seq: number) => new Set(landed.slice(seq).flatMap((write) => (write.table === table ? [write.id] : []))),
    /** Forgets every count when the account signs out, and ends what is out. */
    reset(): void {
      unsent.clear();
      landed.length = 0;
      writes$.set({ waiting: 0, refused: 0 });
      wake();
    },
  };
}
