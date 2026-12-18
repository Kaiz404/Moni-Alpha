import { internal, observable, observe, syncState, when, type Observable, type ObservableParam } from '@legendapp/state';
import { synced } from '@legendapp/state/sync';
import { syncedCrud } from '@legendapp/state/sync-plugins/crud';
import { firstWalletCurrency, toFinanceWallet, type FinanceWallet, type FirstPull } from '@repo/core';
import { VIEW_PREF_DEFAULTS, type OnboardingMark, type OnboardingPlatform, type OnboardingStep, type UserPreferences, type ViewPrefKey, type ViewPrefs } from '@repo/types';

import { CHANGES_CAP, createRowGateway, type Failure, type ListResult, type Row } from './gateway';
import type { MoniPersist } from './persist';
import { adoptMainCurrency, fetchProfilePreferences, recordOnboardingStep, saveViewPref } from './profile';
import { createRowSync } from './row-sync';
import type { StoredRow, SyncedTable } from '@repo/core';

import type { MoniSupabase } from './supabase';

type WriteParams = {
  onError: (error: Error, params: Record<string, unknown>) => void;
  cancelRetry?: boolean;
};
type ListParams = WriteParams & { lastSync?: number };
type FeedPayload = { eventType: 'INSERT' | 'UPDATE' | 'DELETE'; new: Row; old: Row };
type FeedParams = {
  value$: Observable<Record<string, Row> | undefined>;
  update: (params: { value: Row[]; mode?: 'merge' }) => void;
};

/** Legend-State's retry of a pull that got no answer. A write's retry is `row-sync.ts`'s. */
const PULL_RETRY = { infinite: true, backoff: 'exponential', delay: 1_000, maxDelay: 5 * 60_000 } as const;
/** Whose rows the device holds, kept beside them. */
const HELD_ACCOUNT = 'held-account';
/** Marks a table a pull has landed for on this device since its rows were last cleared. */
const landedFlag = (table: SyncedTable) => `landed:${table}`;
/** How long a table's first pull, on a device no pull of it has reached, may go without landing before it counts as lost (M5). */
const FIRST_PULL_WAIT = 10_000;
/** How long a catch-up waits for the rest of one rejoin's channels before it asks. */
const CATCH_UP_DELAY = 1_000;
/** How far before the newest change seen a catch-up starts: `updated_at` is stamped when a write's transaction starts, so a slow one can commit after a newer row was seen. */
const CATCH_UP_MARGIN = 5 * 60_000;

/** The onboarding step a row reaching the server for the first time can mark. */
const ONBOARDING_STEP_OF_CREATE: Partial<Record<SyncedTable, 'wallet_made' | 'first_entry'>> = {
  wallets: 'wallet_made',
  transactions: 'first_entry',
};
const DAY_MS = 24 * 60 * 60 * 1000;
/** The server's own test for `signed_up`: an account made in the last day. */
const isNewAccount = (user: { created_at?: string } | undefined) =>
  !!user?.created_at && Date.now() - Date.parse(user.created_at) < DAY_MS;

/** What signing out does on one platform besides clearing the store, such as the phone's capture queue. */
export type SignOutEffects = {
  beforeClear?: () => void | Promise<void>;
  afterClear?: () => void | Promise<void>;
};

export type CreateMoniStoreOptions = {
  supabase: MoniSupabase;
  persist: MoniPersist;
  uuid: () => string;
  /** The app the onboarding record names for each step this store marks. */
  platform: OnboardingPlatform;
};

/**
 * The synced ledger both apps hold: one Legend observable per table, pulled in pages, merged with
 * realtime, persisted by the platform's plugin, and written back with revive and retry rules.
 */
export function createMoniStore({ supabase, persist, uuid, platform }: CreateMoniStoreOptions) {
  const gateway = createRowGateway(supabase);

  /**
   * Steps already sent this session. The server keeps the first of each anyway; this spares a request
   * per write. Sent in order, so signed_up lands before the steps that need it.
   */
  const onboardingSent = new Set<OnboardingStep>();
  let onboardingQueue: Promise<unknown> = Promise.resolve();
  // Bumped by clearStore, so a mark or write still queued when one account signs out never lands on the next.
  let accountNumber = 0;
  function markOnboarding(step: 'signed_up' | 'wallet_made' | 'first_entry'): void {
    if (onboardingSent.has(step)) return;
    onboardingSent.add(step);
    const account = accountNumber;
    onboardingQueue = onboardingQueue
      .then(() => (account === accountNumber ? recordOnboardingStep(supabase, platform, step) : undefined))
      .catch(() => {
        if (account === accountNumber) onboardingSent.delete(step);
      });
  }
  const persistOptions = { plugin: persist.plugin, retrySync: true as const };

  /** True when Supabase has a signed-in user and the app has started observing the tables. */
  const authReady$ = observable(false);
  const waitForAuth = () => authReady$.get();

  /** `row-sync.ts` has tried the write until it landed or was refused, so Legend-State's own retry is called off. */
  function failWrite(params: WriteParams, failed: Failure, source: string, input: unknown): never {
    params.cancelRetry = true;
    params.onError(new Error(failed.message), { setParams: params, source, type: 'set', retry: params, input });
    throw new Error(failed.message);
  }

  const reauth = () => void supabase.auth.refreshSession().catch(() => {});
  const rowSync = createRowSync({ account: () => accountNumber, reauth });
  /** Tables whose last pull got no answer and is trying again on its own, which Legend-State's state never shows. */
  const unanswered$ = observable<Partial<Record<SyncedTable, boolean>>>({});
  /**
   * Tables whose last pull Supabase refused. Legend-State's error can't say so: a refused write sets it
   * too, and it stays after the next pull lands.
   */
  const refusedPulls$ = observable<Partial<Record<SyncedTable, boolean>>>({});
  /** Tables a pull has landed for since this account's rows came onto the device. */
  const pulled$ = observable<Partial<Record<SyncedTable, boolean>>>({});
  /** Tables whose first pull of this session has gone `FIRST_PULL_WAIT` without landing. */
  const overdue$ = observable<Partial<Record<SyncedTable, boolean>>>({});
  const overdueTimers = new Map<SyncedTable, ReturnType<typeof setTimeout>>();

  // The row is copied as it is now: Legend-State hands over the live object, which later edits change.
  const create = (table: SyncedTable) => async (input: Row, params: WriteParams) => {
    const row = { ...input };
    const result = await rowSync.send(table, row, 'create', (signal) => gateway.createOrRevive(table, row, signal));
    if (!result.ok) return failWrite(params, result, 'create', input);
    const step = ONBOARDING_STEP_OF_CREATE[table];
    if (step) markOnboarding(step);
    return result.row;
  };

  const update = (table: SyncedTable) => async (input: Row, params: WriteParams) => {
    const row = { ...input };
    const result = await rowSync.send(table, row, 'update', (signal) => gateway.update(table, row, signal));
    if (!result.ok) return failWrite(params, result, 'update', input);
    return result.row;
  };

  /** Tables whose next pull reads every row and leaves the device holding what the server holds. */
  const fullPulls = new Set<SyncedTable>();

  /**
   * What a full pull hands Legend-State: the server's rows, and a deleted mark for each row the device
   * held when the pull began that the server no longer holds. Legend-State's own reset empties the
   * table first, which also drops a row this device made that has not landed yet, and with it the
   * write. So a row is never marked while a write to it is pending, nor when one landed during the
   * pull (the pull may have read the table before it), nor when the row came in during the pull.
   */
  function leavingOnlyServerRows(table: SyncedTable, heldBefore: string[], landed: Set<string>, rows: Row[]): Row[] {
    const pending = Object.keys(syncState(tables[table]).peek().getPendingChanges?.() ?? {}).map((path) => path.split('/')[0]);
    const kept = new Set([...rows.map((row) => String(row.id)), ...pending, ...landed]);
    const gone = heldBefore.filter((id) => !kept.has(id));
    return [...rows, ...gone.map((id) => ({ id, deleted: true }))];
  }

  const fullList = async (table: SyncedTable, cut: AbortSignal): Promise<ListResult> => {
    const heldBefore = Object.keys((tables[table].peek() as Record<string, unknown> | undefined) ?? {});
    const seq = rowSync.seq();
    const result = await gateway.list(table, undefined, cut);
    if (!result.ok) return result;
    fullPulls.delete(table);
    return { ok: true as const, rows: leavingOnlyServerRows(table, heldBefore, rowSync.landedSince(table, seq), result.rows) };
  };

  /**
   * Each pull of a table still out, under the wake it started in. A sign-in asks for every table twice
   * at once (the screens' wait for auth and `pullAll`), and a pull asked for while one is out joins it.
   */
  const pullsOut = new Map<SyncedTable, { cut: AbortSignal; result: Promise<ListResult> }>();
  function pull(table: SyncedTable, lastSync: number | undefined): Promise<ListResult> {
    const cut = rowSync.woken();
    const out = pullsOut.get(table);
    if (out?.cut === cut) return out.result;
    if (!overdueTimers.has(table) && !persist.flags.getString(landedFlag(table))) {
      overdueTimers.set(table, setTimeout(() => overdue$[table].set(true), FIRST_PULL_WAIT));
    }
    const result = (fullPulls.has(table) ? fullList(table, cut) : gateway.list(table, lastSync, cut)).finally(() => {
      if (pullsOut.get(table)?.result === result) pullsOut.delete(table);
    });
    pullsOut.set(table, { cut, result });
    return result;
  }

  // `wake` (Retry, the network or the app coming back) drops a pull still waiting, as it does a write.
  const list = (table: SyncedTable) => async (params: ListParams) => {
    const result = await pull(table, params.lastSync);
    unanswered$[table].set(!result.ok && result.retryable);
    refusedPulls$[table].set(!result.ok && !result.retryable);
    if (result.ok) {
      clearTimeout(overdueTimers.get(table));
      pulled$[table].set(true);
      persist.flags.set(landedFlag(table), '1');
      see(result.rows);
      if (catchUpOwed) askCatchUp();
      return result.rows;
    }
    if (result.reauth) reauth();
    // Thrown, so Legend-State's retry runs it again.
    if (result.retryable) throw new Error(result.message);
    params.cancelRetry = true;
    params.onError(new Error(result.message), { getParams: params, source: 'list', type: 'get', retry: params });
    return null;
  };

  let channels = 0;
  /** Each table's change feed, for a catch-up to hand the rows the feed missed. */
  const feeds = new Map<SyncedTable, FeedParams>();
  /** The newest `updated_at` the server stamped on a row this account's pulls or feeds brought. */
  let newestSeen = 0;
  function see(rows: Row[]): void {
    for (const row of rows) {
      const at = Date.parse(String(row.updated_at));
      if (at > newestSeen) newestSeen = at;
    }
  }

  /**
   * When each row a feed brought was deleted, by its server stamp (Infinity for a hard delete). Legend-State
   * drops a deleted row, so a catch-up answer read before the delete would otherwise find nothing held
   * and put the row back.
   */
  const gone = new Map<string, number>();
  const goneKey = (table: SyncedTable, id: unknown) => `${table} ${String(id)}`;

  /** Hands a table's changed rows to its feed; a version older than the one the device holds, or than its delete, is dropped. */
  function deliver(table: SyncedTable, params: FeedParams, versions: Row[]): void {
    see(versions);
    const held = params.value$.peek();
    const fresh = versions.filter(
      (version) =>
        Date.parse(String(version.updated_at)) > (gone.get(goneKey(table, version.id)) ?? -Infinity) &&
        rowSync.isNewer(table, version, held?.[String(version.id)]),
    );
    for (const version of fresh) {
      if (version.deleted === true) gone.set(goneKey(table, version.id), Date.parse(String(version.updated_at)));
    }
    if (fresh.length) params.update({ value: fresh, mode: 'merge' });
  }

  /** Postgres's change feed for one table. Each time it joins again after a drop, the store catches up on what it missed. */
  const subscribe = (table: SyncedTable) => (params: FeedParams) => {
    feeds.set(table, params);
    let joined = false;
    const channel = supabase
      .channel(`moni_${table}_${(channels += 1)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, (payload: FeedPayload) => {
        if (payload.eventType === 'DELETE') {
          gone.set(goneKey(table, payload.old.id), Infinity);
          params.update({ value: [{ ...payload.old, [internal.symbolDelete]: true }] });
          return;
        }
        deliver(table, params, [payload.new]);
      })
      .subscribe((status: string) => {
        // The drop is where the missed changes start, whatever another table's feed brings before this one is back.
        if (status !== 'SUBSCRIBED') {
          if (joined) catchUpFrom ??= newestSeen;
          return;
        }
        if (joined) askCatchUp();
        joined = true;
      });
    return () => {
      if (feeds.get(table) === params) feeds.delete(table);
      void channel.unsubscribe();
    };
  };

  /**
   * Realtime never replays what happened while its socket was down, and Legend-State's lastSync has
   * already moved past those rows with the first change fed after it, so a pull from lastSync can't
   * bring them either. A catch-up asks `sync_changes` for every table's rows changed since a margin
   * before the newest change seen. One rejoin joins every table's channel again, so the asks of one
   * drop wait `CATCH_UP_DELAY` and send one request. Before any pull of this account has landed there
   * is nothing to measure from, so the catch-up waits for one; one that failed waits for `wake`.
   */
  let catchUpTimer: ReturnType<typeof setTimeout> | undefined;
  let catchUpOwed = false;
  let catchingUp = false;
  /** A rejoin or wake came while a catch-up was out; `wake` may have cut that one off, so another goes after it. */
  let catchUpAgain = false;
  /** The newest change seen when a feed dropped (or came back), kept until a catch-up lands: a change fed since then would skip the drop's rows. */
  let catchUpFrom: number | null = null;
  function askCatchUp(): void {
    catchUpFrom ??= newestSeen;
    clearTimeout(catchUpTimer);
    catchUpTimer = setTimeout(() => void catchUp(), CATCH_UP_DELAY);
  }
  async function catchUp(): Promise<void> {
    if (catchingUp) {
      catchUpAgain = true;
      return;
    }
    if (!authReady$.peek()) {
      catchUpOwed = true;
      return;
    }
    if (!newestSeen && !Object.keys(pulled$.peek()).length) {
      catchUpOwed = true;
      return;
    }
    catchingUp = true;
    catchUpOwed = false;
    const account = accountNumber;
    const since = new Date(Math.max(0, (catchUpFrom || newestSeen) - CATCH_UP_MARGIN)).toISOString();
    const result = await gateway.changesSince(since, rowSync.woken());
    catchingUp = false;
    const again = catchUpAgain;
    catchUpAgain = false;
    if (account !== accountNumber) return;
    if (!result.ok) {
      catchUpOwed = true;
      if (result.reauth) reauth();
      if (again) askCatchUp();
      return;
    }
    if (!again) catchUpFrom = null;
    for (const [table, rows] of Object.entries(result.tables) as [SyncedTable, Row[]][]) {
      if (rows.length >= CHANGES_CAP) {
        // A pull of this table already out would take this one's place, so the full pull goes after it.
        void (pullsOut.get(table)?.result ?? Promise.resolve()).then(() => {
          if (account !== accountNumber) return;
          fullPulls.add(table);
          return syncState(tables[table]).get().sync?.();
        });
        continue;
      }
      const feed = feeds.get(table);
      if (feed && rows.length) deliver(table, feed, rows);
    }
    if (again) askCatchUp();
  }

  /** The network or the app is back: drops every request still out, sends each waiting write now, and catches up if one is owed. */
  function wake(): void {
    rowSync.wake();
    if (catchingUp) catchUpAgain = true;
    else if (catchUpOwed) askCatchUp();
  }

  function syncTable<T extends SyncedTable>(table: T): Record<string, StoredRow<T>> {
    // Inferring the row type from the client's schema over a union of tables never finishes; StoredRow names it.
    const sync = syncedCrud as unknown as (props: object) => Record<string, StoredRow<T>>;
    return sync({
      list: list(table),
      create: create(table),
      update: update(table),
      subscribe: subscribe(table),
      mode: 'merge',
      changesSince: 'last-sync',
      fieldCreatedAt: 'created_at',
      fieldUpdatedAt: 'updated_at',
      fieldDeleted: 'deleted',
      updatePartial: false,
      generateId: uuid,
      retry: PULL_RETRY,
      persist: { name: table, ...persistOptions },
      waitFor: waitForAuth,
      waitForSet: waitForAuth,
    });
  }

  const tables = {
    wallets: observable(syncTable('wallets')),
    transactions: observable(syncTable('transactions')),
    categories: observable(syncTable('categories')),
    tags: observable(syncTable('tags')),
    transaction_tags: observable(syncTable('transaction_tags')),
    category_budgets: observable(syncTable('category_budgets')),
    debts: observable(syncTable('debts')),
    debt_activities: observable(syncTable('debt_activities')),
    proposed_transactions: observable(syncTable('proposed_transactions')),
    recurring_overrides: observable(syncTable('recurring_overrides')),
    auto_add_rules: observable(syncTable('auto_add_rules')),
    merchant_aliases: observable(syncTable('merchant_aliases')),
    user_category_prefs: observable(syncTable('user_category_prefs')),
    splits: observable(syncTable('splits')),
  } satisfies Record<SyncedTable, Observable<unknown>>;

  /** The profile's read still out and the account it is for; a read asked for meanwhile joins it, as a table's pull does. */
  let profileOut: { account: number; result: Promise<UserPreferences> } | null = null;
  function readProfile(): Promise<UserPreferences> {
    if (profileOut?.account === accountNumber) return profileOut.result;
    const result = fetchProfilePreferences(supabase).finally(() => {
      if (profileOut?.result === result) profileOut = null;
    });
    profileOut = { account: accountNumber, result };
    return result;
  }
  const profilePreferences$ = observable<UserPreferences | undefined>(
    synced({
      get: readProfile,
      persist: { name: 'profile_preferences', ...persistOptions },
      waitFor: waitForAuth,
    }),
  );

  /** This session's view choices, laid over the account's until sign-out, so a pull that left before a pick never undoes it. */
  const viewPrefPicks$ = observable<Partial<ViewPrefs>>({});
  let viewPrefWrites: Promise<unknown> = Promise.resolve();
  /**
   * A view choice shows at once and is sent in the background, one write after another so quick picks
   * land in order. A failed write is dropped without a word; the pick still holds on this device until sign-out.
   */
  function setViewPref<K extends ViewPrefKey>(key: K, value: ViewPrefs[K]): void {
    viewPrefPicks$.assign({ [key]: value });
    const preferences = profilePreferences$.peek();
    if (preferences) profilePreferences$.set({ ...preferences, view_prefs: { ...(preferences.view_prefs ?? VIEW_PREF_DEFAULTS), [key]: value } });
    viewPrefWrites = viewPrefWrites.then(() => saveViewPref(supabase, key, value)).catch(() => {});
  }

  /** One view choice: this session's pick, else the account's, else undefined while the profile isn't on the device. */
  function viewPref<K extends ViewPrefKey>(key: K): ViewPrefs[K] | undefined {
    return (viewPrefPicks$[key].get() as ViewPrefs[K] | undefined) ?? profilePreferences$.get()?.view_prefs?.[key];
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each table's row type differs; callers that walk them all only sync or clear.
  const all: Observable<any>[] = [...Object.values(tables), profilePreferences$];

  let syncing: Promise<void> | null = null;

  /**
   * Resolves once the pull in flight, if any, has finished, for work that needs the server's rows
   * first.
   */
  function whenStoreSynced(): Promise<void> {
    return syncing ?? Promise.resolve();
  }

  /** Where a table's first pull of this session stands, read so an observer follows it (see `loadStateOf`). */
  function firstPull(table: SyncedTable): FirstPull {
    if (syncState(tables[table]).isLoaded.get()) return 'landed';
    if (refusedPulls$[table].get()) return 'refused';
    if (!persist.flags.getString(landedFlag(table))) return overdue$[table].get() ? 'lost' : 'out';
    return unanswered$[table].get() ? 'unanswered' : 'out';
  }

  /**
   * Resolves true once a pull of each table has landed for the account signed in now, or false when
   * that account's rows leave the device first. A pull with no answer or a refused one never counts,
   * and Legend-State's own sync resolves before its pull lands, so this is the wait for the server's rows.
   */
  function whenPulled(wanted: readonly SyncedTable[]): Promise<boolean> {
    const account = accountNumber;
    return when(() => accountNumber !== account || wanted.every((table) => pulled$[table].get())).then(() => account === accountNumber);
  }

  /**
   * A user is signed in: lets sync run and pulls. A session that ended without Sign out (a revoked
   * token) leaves its rows on the device, unsent ones included, so when the device holds another
   * account's, the platform's sign-out clean-up runs and the store is cleared first. Sync stays off
   * until then, so nothing of that account is shown or sent under this one.
   */
  async function startSync(options: { fullReset?: boolean } = {}, effects: Pick<SignOutEffects, 'beforeClear'> = {}): Promise<void> {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) return;
    const held = persist.flags.getString(HELD_ACCOUNT);
    if (held && held !== userId) {
      authReady$.set(false);
      await effects.beforeClear?.();
      await clearStore();
    }
    persist.flags.set(HELD_ACCOUNT, userId);
    authReady$.set(true);
    return enableStoreSync(options);
  }

  async function pullAll(options: { fullReset?: boolean }): Promise<void> {
    if (!authReady$.get()) return;
    /** Turns one observable's sync on and says whether its next pull reads everything. */
    const opened = async (obs$: ObservableParam): Promise<boolean> => {
      const state$ = syncState(obs$);
      state$.assign({ isSyncEnabled: true, isPersistEnabled: true, error: undefined });
      await when(state$.isPersistLoaded);
      return (options.fullReset ?? false) || !state$.isLoaded.peek();
    };
    // A table's full pull is `list`'s work. Legend-State's reset is for the preferences, which
    // hold no rows to lose. Neither stamps lastSync from the device's clock: a fast one would skip rows
    // the server stamps before it.
    for (const table of Object.keys(tables) as SyncedTable[]) {
      if (await opened(tables[table])) fullPulls.add(table);
      await syncState(tables[table]).get().sync?.();
    }
    await syncState(profilePreferences$).get().sync?.({ resetLastSync: await opened(profilePreferences$) });
    await markStepsOnServer();
    keepFirstWalletCurrency();
  }

  /** The user's Retry: drops what is stuck, sends every waiting write now, and pulls again. */
  function retryNow(): Promise<void> {
    wake();
    return enableStoreSync();
  }

  let stopKeepingCurrency: (() => void) | null = null;

  /**
   * Adopting a first wallet's currency is a write the wallet's save doesn't wait for, so a reload or a
   * killed app can cut it off while the wallet still lands, sometimes after the next pull. From the
   * first pull on, while no currency is stored and a wallet is there, the oldest wallet's is adopted.
   */
  function keepFirstWalletCurrency(): void {
    if (stopKeepingCurrency) return;
    let adopting = false;
    stopKeepingCurrency = observe(() => {
      const preferences = profilePreferences$.get();
      if (!preferences || preferences.currency || adopting) return;
      const rows = Object.values((tables.wallets.get() as Record<string, Row> | undefined) ?? {});
      const first = firstWalletCurrency(rows.map(toFinanceWallet).filter((wallet): wallet is FinanceWallet => wallet !== null));
      if (!first) return;
      adopting = true;
      void adoptMainCurrency(supabase, first)
        .then(async (kept) => profilePreferences$.set(kept ?? (await fetchProfilePreferences(supabase))))
        .catch(() => {})
        .finally(() => {
          adopting = false;
        });
    });
  }

  /**
   * A reload or a killed app can cut off a step's mark after its row reached the server, so each pull
   * of a new account asks the server whether it holds a row for each step not yet sent. The local rows
   * can't answer: the pull may not have landed yet, and a create retried after it lands goes out as an
   * update, which marks nothing.
   */
  async function markStepsOnServer(): Promise<void> {
    const account = accountNumber;
    const { data } = await supabase.auth.getSession();
    if (!isNewAccount(data.session?.user)) return;
    markOnboarding('signed_up');
    const unsent = (Object.entries(ONBOARDING_STEP_OF_CREATE) as [SyncedTable, 'wallet_made' | 'first_entry'][]).filter(
      ([, step]) => !onboardingSent.has(step),
    );
    await Promise.all(
      unsent.map(async ([table, step]) => {
        const { data: rows } = await supabase.from(table).select('id').limit(1);
        if (rows?.length && account === accountNumber) markOnboarding(step);
      }),
    );
  }

  /** Pulls from Supabase again. Sign-in goes through `startSync`. */
  function enableStoreSync(options: { fullReset?: boolean } = {}): Promise<void> {
    const run = pullAll(options).finally(() => {
      if (syncing === run) syncing = null;
    });
    syncing = run;
    return run;
  }

  /** Wipes the local copy and its sync metadata, not just the persisted rows. */
  async function clearStore(): Promise<void> {
    authReady$.set(false);
    for (const obs$ of all) {
      const state$ = syncState(obs$);
      state$.isSyncEnabled.set(false);
      state$.isPersistEnabled.set(false);
    }
    await Promise.all(
      all.map(async (obs$) => {
        const state$ = syncState(obs$);
        const { reset } = state$.get();
        if (reset) return reset();
        await state$.get().resetPersistence?.();
        obs$.set({});
      }),
    );
    persist.flags.clearAll();
    stopKeepingCurrency?.();
    stopKeepingCurrency = null;
    accountNumber += 1;
    onboardingSent.clear();
    rowSync.reset();
    clearTimeout(catchUpTimer);
    catchUpOwed = false;
    catchUpAgain = false;
    catchUpFrom = null;
    newestSeen = 0;
    gone.clear();
    unanswered$.set({});
    refusedPulls$.set({});
    pulled$.set({});
    overdueTimers.forEach(clearTimeout);
    overdueTimers.clear();
    overdue$.set({});
    viewPrefPicks$.set({});
  }

  /**
   * Ends sync the moment the session ends, wherever it ended (another tab, a revoked token), and marks
   * signed_up for an account made in the last day; the server makes the same check.
   */
  function watchSession(): () => void {
    const seen = (user: { created_at?: string } | undefined) => {
      if (!user) authReady$.set(false);
      else if (isNewAccount(user)) markOnboarding('signed_up');
    };
    void supabase.auth.getSession().then(({ data }) => seen(data.session?.user));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => seen(session?.user));
    return () => data.subscription.unsubscribe();
  }

  /** Stops sync, runs the platform's own clean-up, clears the store, then ends the Supabase session. */
  async function signOutEverywhere(effects: SignOutEffects = {}): Promise<void> {
    authReady$.set(false);
    await effects.beforeClear?.();
    await clearStore();
    await effects.afterClear?.();
    // Offline, or with the user already deleted, the server can't end the session; this device still forgets it.
    const { error } = await supabase.auth.signOut();
    if (error) await supabase.auth.signOut({ scope: 'local' });
  }

  return {
    supabase,
    tables,
    all,
    authReady$,
    wallets$: tables.wallets,
    transactions$: tables.transactions,
    categories$: tables.categories,
    tags$: tables.tags,
    transactionTags$: tables.transaction_tags,
    categoryBudgets$: tables.category_budgets,
    debts$: tables.debts,
    debtActivities$: tables.debt_activities,
    proposedTransactions$: tables.proposed_transactions,
    recurringOverrides$: tables.recurring_overrides,
    autoAddRules$: tables.auto_add_rules,
    merchantAliases$: tables.merchant_aliases,
    categoryPrefs$: tables.user_category_prefs,
    splits$: tables.splits,
    profilePreferences$,
    /**
     * Rows whose write has failed and not landed since: `waiting` ones are still being tried, `refused`
     * ones Supabase turned down, which no retry in this session sends. A successful pull resets neither.
     */
    writes$: rowSync.writes$,
    onWriteRefused: rowSync.onRefused,
    wake,
    unanswered$,
    refusedPulls$,
    firstPull,
    retryNow,
    setViewPref,
    viewPref,
    startSync,
    enableStoreSync,
    whenStoreSynced,
    whenPulled,
    clearStore,
    watchSession,
    signOutEverywhere,
    /** Records an onboarding step on this store's platform; see `recordOnboardingStep`. */
    recordOnboardingStep: (...mark: OnboardingMark) => recordOnboardingStep(supabase, platform, ...mark),
  };
}

export type MoniStore = ReturnType<typeof createMoniStore>;
