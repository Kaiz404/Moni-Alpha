import { internal, observable, observe, syncState, when, type Observable } from '@legendapp/state';
import { synced } from '@legendapp/state/sync';
import { syncedCrud } from '@legendapp/state/sync-plugins/crud';
import { firstWalletCurrency, toFinanceWallet, type AiConsent, type FinanceWallet } from '@repo/core';
import type { OnboardingMark, OnboardingPlatform, OnboardingStep, UserPreferences } from '@repo/types';

import { createRowGateway, type Failure, type Row, type RowResult } from './gateway';
import type { MoniPersist } from './persist';
import { adoptMainCurrency, fetchAiConsent, fetchProfilePreferences, recordOnboardingStep } from './profile';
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

const RETRY = { infinite: true, backoff: 'exponential', delay: 1_000, maxDelay: 5 * 60_000 } as const;
/** How long a write waits for its answer before it counts as lost. React Native's fetch on Android never gives up on its own. */
const WRITE_TIMEOUT = 30_000;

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

  /** Stops Legend-State retrying a write Supabase refused rather than one that never arrived. */
  function failWrite(params: WriteParams, failed: Failure, source: string, input: unknown): never {
    if (!failed.retryable) params.cancelRetry = true;
    params.onError(new Error(failed.message), { setParams: params, source, type: 'set', retry: params, input });
    throw new Error(failed.message);
  }

  const rowSync = createRowSync();

  /**
   * Rows whose last write has not reached Supabase, by `table/id`: still trying, or refused. Legend-State
   * keeps a refused write pending on this device and sends it again on the next start, so the row stays
   * counted until a write to it lands, or it would vanish from the server without a word.
   */
  const unsent$ = observable<Record<string, 'trying' | 'refused'>>({});
  let wake = () => {};
  let woken = new Promise<void>((resolve) => (wake = resolve));

  /** Sends every write waiting on the network now, rather than at its next attempt. */
  function retryWrites(): void {
    const wakeAll = wake;
    woken = new Promise<void>((resolve) => (wake = resolve));
    wakeAll();
  }

  /**
   * Tries a write until it reaches Supabase or is refused. Legend-State's own retry can't be cut short,
   * and after a few minutes offline its next attempt is minutes away, so the write retries here, where
   * `retryWrites` (Retry, the network coming back) can send it at once. A request still waiting then is
   * dropped and sent again, since one begun on a network that went away may never get an answer.
   */
  async function untilSent(table: SyncedTable, row: Row, attempt: (signal: AbortSignal) => Promise<RowResult>): Promise<RowResult> {
    const key = `${table}/${String(row.id)}`;
    const account = accountNumber;
    for (let tries = 0; ; tries += 1) {
      const wokenBefore = woken;
      const request = new AbortController();
      const timer = setTimeout(() => request.abort(), WRITE_TIMEOUT);
      void wokenBefore.then(() => request.abort());
      const result = await attempt(request.signal).finally(() => clearTimeout(timer));
      if (account !== accountNumber) return { ok: false, message: 'Signed out', retryable: false };
      if (result.ok) unsent$[key]!.delete();
      else if (!result.retryable) unsent$[key]!.set('refused');
      if (result.ok || !result.retryable) return result;
      unsent$[key]!.set('trying');
      if (woken !== wokenBefore) continue;
      const delay = Math.min(RETRY.delay * 2 ** tries, RETRY.maxDelay);
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, delay);
        void woken.then(() => {
          clearTimeout(timer);
          resolve();
        });
      });
    }
  }

  /** One set per full pull still out, of the `table/id` of each write that landed since that pull began. */
  const landedDuringPull = new Set<Set<string>>();
  const noteLanded = (table: SyncedTable, row: Row) => landedDuringPull.forEach((landed) => landed.add(`${table}/${String(row.id)}`));

  // The row is copied as it is now: Legend-State hands over the live object, which later edits change.
  const create = (table: SyncedTable) => async (input: Row, params: WriteParams) => {
    const row = { ...input };
    const result = await rowSync.send(table, row, 'create', () => untilSent(table, row, (signal) => gateway.createOrRevive(table, row, signal)));
    if (!result.ok) return failWrite(params, result, 'create', input);
    noteLanded(table, row);
    const step = ONBOARDING_STEP_OF_CREATE[table];
    if (step) markOnboarding(step);
    return result.row;
  };

  const update = (table: SyncedTable) => async (input: Row, params: WriteParams) => {
    const row = { ...input };
    const result = await rowSync.send(table, row, 'update', () => untilSent(table, row, (signal) => gateway.update(table, row, signal)));
    if (!result.ok) return failWrite(params, result, 'update', input);
    noteLanded(table, row);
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
    const kept = new Set([...rows.map((row) => String(row.id)), ...pending]);
    const gone = heldBefore.filter((id) => !kept.has(id) && !landed.has(`${table}/${id}`));
    return [...rows, ...gone.map((id) => ({ id, deleted: true }))];
  }

  const list = (table: SyncedTable) => async (params: ListParams) => {
    const full = fullPulls.has(table);
    const heldBefore = Object.keys((tables[table].peek() as Record<string, unknown> | undefined) ?? {});
    const landed = new Set<string>();
    if (full) landedDuringPull.add(landed);
    // Retry, the network or the app coming back drops a pull still waiting, as it does a write.
    const cut = new AbortController();
    void woken.then(() => cut.abort());
    const result = await gateway.list(table, full ? undefined : params.lastSync, cut.signal).finally(() => landedDuringPull.delete(landed));
    if (result.ok) {
      if (!full) return result.rows;
      fullPulls.delete(table);
      return leavingOnlyServerRows(table, heldBefore, landed, result.rows);
    }
    // Thrown, so Legend-State's retry runs it again.
    if (result.retryable) throw new Error(result.message);
    params.cancelRetry = true;
    params.onError(new Error(result.message), { getParams: params, source: 'list', type: 'get', retry: params });
    return null;
  };

  let channels = 0;

  /** Postgres's change feed for one table; a version older than the one the device holds is dropped. */
  const subscribe = (table: SyncedTable) => (params: FeedParams) => {
    const channel = supabase
      .channel(`moni_${table}_${(channels += 1)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, (payload: FeedPayload) => {
        if (payload.eventType === 'DELETE') {
          params.update({ value: [{ ...payload.old, [internal.symbolDelete]: true }] });
          return;
        }
        const version = payload.new;
        const id = String(version.id);
        if (rowSync.isNewer(`${table}/${id}`, version, params.value$.peek()?.[id])) {
          params.update({ value: [version], mode: 'merge' });
        }
      })
      .subscribe();
    return () => void channel.unsubscribe();
  };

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
      retry: RETRY,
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

  const profilePreferences$ = observable<UserPreferences | undefined>(
    synced({
      get: () => fetchProfilePreferences(supabase),
      persist: { name: 'profile_preferences', ...persistOptions },
      waitFor: waitForAuth,
    }),
  );

  let aiConsentEdits = 0;
  /** The user's choice about Moni's AI (`ai_consents`). Undefined until the first fetch lands. */
  const aiConsent$: Observable<AiConsent | undefined> = observable<AiConsent | undefined>(
    synced({
      // A pull that started before the user's last change answers what the server held then; it keeps the change.
      get: async () => {
        const edits = aiConsentEdits;
        const fetched = await fetchAiConsent(supabase);
        return edits === aiConsentEdits ? fetched : aiConsent$.peek();
      },
      persist: { name: 'ai_consent', ...persistOptions },
      waitFor: waitForAuth,
    }),
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each table's row type differs; callers that walk them all only sync or clear.
  const all: Observable<any>[] = [...Object.values(tables), profilePreferences$, aiConsent$];

  let syncing: Promise<void> | null = null;

  /**
   * Resolves once the pull in flight, if any, has finished, for work that needs the server's rows
   * first.
   */
  function whenStoreSynced(): Promise<void> {
    return syncing ?? Promise.resolve();
  }

  async function pullAll(options: { fullReset?: boolean }): Promise<void> {
    if (!authReady$.get()) return;
    const tableOf = new Map<unknown, SyncedTable>((Object.keys(tables) as SyncedTable[]).map((table) => [tables[table], table]));
    for (const obs$ of all) {
      const state$ = syncState(obs$);
      state$.assign({ isSyncEnabled: true, isPersistEnabled: true, error: undefined });
      await when(state$.isPersistLoaded);
      const needsFullPull = (options.fullReset ?? false) || !state$.isLoaded.peek();
      const table = tableOf.get(obs$);
      if (table && needsFullPull) fullPulls.add(table);
      // A table's full pull is `list`'s work. Legend-State's reset is for the two single values, which
      // hold no rows to lose. Neither stamps lastSync from the device's clock: a fast one would skip rows
      // the server stamps before it.
      await state$.get().sync?.({ resetLastSync: needsFullPull && !table });
    }
    await markStepsOnServer();
    keepFirstWalletCurrency();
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

  /** Turn sync on and pull from Supabase, after sign-in or when the tables become observed. */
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
    unsent$.set({});
    retryWrites();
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
    aiConsent$,
    /** How many rows hold a write that has not reached Supabase after trying, refused ones included. */
    unsentWrites$: observable(() => Object.keys(unsent$.get()).length),
    /** How many rows hold a write Supabase refused, which no retry in this session sends. */
    refusedWrites$: observable(() => Object.values(unsent$.get()).filter((state) => state === 'refused').length),
    retryWrites,
    /** Moves the AI choice at once, before the server has it; only a pull started after this reads the server again. */
    setAiConsent: (consent: AiConsent) => {
      aiConsentEdits += 1;
      aiConsent$.set(consent);
    },
    enableStoreSync,
    whenStoreSynced,
    clearStore,
    watchSession,
    signOutEverywhere,
    /** Records an onboarding step on this store's platform; see `recordOnboardingStep`. */
    recordOnboardingStep: (...mark: OnboardingMark) => recordOnboardingStep(supabase, platform, ...mark),
  };
}

export type MoniStore = ReturnType<typeof createMoniStore>;
