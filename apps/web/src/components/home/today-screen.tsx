'use client';

import { useValue } from '@legendapp/state/react';
import { updateProfilePreferences } from '@repo/data';
import {
  DEFAULT_RHYTHM,
  addDays,
  categoryLedger,
  chainLine,
  formatMoney,
  guessAmount,
  habitChain,
  habitDays,
  habitGuesses,
  headerDate,
  planTransaction,
  withOpenedDay,
  type HabitGuess,
  sumInCurrency,
} from '@repo/core';
import { HABIT_DAYS_KEPT } from '@repo/types';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { AskMoniMark, Cat } from '@/components/brand';
import { Icon } from '@/components/icon';
import { Bubble, Glyph } from '@/components/ledger/glyph';
import { Page } from '@/components/shell/page';
import { Grow } from '@/components/states/grow';
import { LoadError } from '@/components/states/load-error';
import { Block } from '@/components/states/skeleton';
import { useShellApi } from '@/components/shell/shell-context';
import { commit, planContext } from '@/lib/ledger/commit';
import { loadState } from '@/lib/ledger/load-state';
import { useLedger, type Ledger } from '@/lib/ledger/use-ledger';
import { moniStore } from '@/lib/moni-store';
import { captureName, reviewHref } from '@/lib/review-view';
import { PanelField, PhoneField } from './home-field';
import { SpentHero, SpentHeroBlocks } from './spent-hero';
import './home.css';
import './today.css';

const DOTS = 7;
const CAUGHT_SHOWN = 5;

/** Opening the summary counts today for the chain: written once, after the preferences arrived. */
function useRecordOpened(ledger: Ledger, today: string) {
  const preferences = useValue(() => (typeof window === 'undefined' ? undefined : moniStore().profilePreferences$.get()));
  const opened = preferences?.habit_days;
  useEffect(() => {
    if (!ledger.mounted || !preferences || opened?.includes(today)) return;
    const store = moniStore();
    const habit_days = withOpenedDay(opened ?? [], today, HABIT_DAYS_KEPT);
    store.profilePreferences$.set({ ...preferences, habit_days });
    updateProfilePreferences(store.supabase, { habit_days })
      .then((saved) => store.profilePreferences$.set(saved))
      .catch(() => {});
  }, [ledger.mounted, preferences, opened, today]);
  return preferences;
}

/**
 * Today's summary (OB-C3, OB-C4; #158): what the phone's evening notification opens, reached on the web
 * from Home. Today's rings, the chain, then what Moni caught for a user with bank alerts, or one-tap
 * guesses for a user who adds by hand. Opening it counts today.
 */
export function TodayScreen() {
  const ledger = useLedger();
  const { run } = useShellApi();
  const { now, calendar, transactions, currency, projection } = ledger;
  const today = calendar.dayKey(now);
  const preferences = useRecordOpened(ledger, today);
  const rhythm = preferences?.habit_rhythm ?? DEFAULT_RHYTHM;
  const days = useMemo(
    () => habitDays({ opened: preferences?.habit_days ?? [], transactions, proposals: ledger.reviewed, calendar }),
    [preferences?.habit_days, transactions, ledger.reviewed, calendar],
  );
  const chain = habitChain(days, rhythm, today);
  const spend = useMemo(
    () => categoryLedger({ now, transactions, currency, calendar, categoryIds: Object.keys(projection.categoriesById) }),
    [now, transactions, currency, calendar, projection.categoriesById],
  );
  const linked = ledger.wallets.some((wallet) => wallet.notificationPackage);
  const date = ledger.mounted ? headerDate(now, calendar) : '';
  // The chain reads the opened days in the preferences, which pull apart from the ledger.
  const chainKnown = ledger.loaded && preferences !== undefined;
  const state = loadState(ledger, ['transactions'], false);
  const shown = new Set(days);
  const dots = Array.from({ length: DOTS }, (_, i) => shown.has(addDays(today, i - DOTS + 1)));

  return (
    <Page title="Today" sub={date} crumb={{ label: 'Home', href: '/home' }} phone="pushed" back="/home" phoneSub={date}>
      <PhoneField />
      <div className="today" data-loaded={ledger.loaded || undefined}>
        <section aria-label="Today" className="today-field">
          <PanelField />
          <div className="today-head" data-on-field data-block="today-head">
            <span className="today-date" data-only="phone">
              <span className="meta">Today</span>
              <b>{date}</b>
            </span>
            <span className="today-chain-pill num" aria-label={chainKnown ? `${chain.days} day chain` : undefined} aria-busy={!chainKnown || undefined}>
              <Glyph name="hand-coin" size={20} />
              {chainKnown ? `${chain.days} ${chain.days === 1 ? 'day' : 'days'}` : <Block w={44} h={14} tone="field" />}
            </span>
          </div>
          <div data-on-field>
            {state === 'failed' ? (
              <div className="card card-error">
                <LoadError what="your spending" />
              </div>
            ) : state === 'ready' ? (
              <SpentHero spend={spend} period="today" categoriesById={projection.categoriesById} currency={currency} />
            ) : (
              <SpentHeroBlocks rings={1} />
            )}
          </div>
          <div className="today-chain" data-on-field data-block="today-chain">
            <Cat mood={chain.doneToday ? 'celebrate' : 'happy'} size={52} id="today-chain" alive />
            {chainKnown ? (
              <>
                <b>{chainLine(chain, rhythm)}</b>
                <span className="today-dots" aria-hidden="true">
                  {dots.map((on, i) => (
                    <span key={i} className="today-dot" data-on={on || undefined} />
                  ))}
                </span>
              </>
            ) : (
              <>
                <Block w={120} h={14} tone="field" />
                <span className="today-dots">
                  <Block w={113} h={11} tone="field" />
                </span>
              </>
            )}
          </div>
        </section>
        <Grow>
          {state === 'failed' ? null : state === 'loading' ? (
            <SheetBlocks />
          ) : linked ? (
            <Caught ledger={ledger} today={today} />
          ) : (
            <Guesses ledger={ledger} today={today} onType={() => run({ kind: 'ask' })} />
          )}
        </Grow>
      </div>
    </Page>
  );
}

/** The sheet before the first pull, on Moni caught today's frames: Moni can't yet tell caught captures from guesses, so even its title waits. */
function SheetBlocks() {
  return (
    <section className="card today-sheet today-sheet-blank" aria-busy="true" aria-label="Today">
      <div className="today-sheet-head" data-block="today-sheet-head">
        <h2 className="caps" aria-hidden="true">
          <Block w={140} h={12} />
        </h2>
      </div>
      <ul className="today-caught" aria-hidden="true">
        {[110, 90, 150, 100].map((width) => (
          <li key={width} className="today-caught-row" data-block="today-caught-row">
            <Block h={40} shape="circle" />
            <span className="row-text">
              <b>
                <Block w={width} h={13} />
              </b>
              <span className="meta">
                <Block w={120} h={10} />
              </span>
            </span>
            <span className="num today-amount">
              <Block w={64} h={13} />
            </span>
          </li>
        ))}
      </ul>
      <span className="today-done" data-block="today-done">
        <Block h={52} />
      </span>
    </section>
  );
}

/** OB-C3: today's auto-adds and the captures waiting, then Review N. */
function Caught({ ledger, today }: { ledger: Ledger; today: string }) {
  const { transactions, waiting, projection, calendar, currency, walletNames } = ledger;
  const auto = transactions.filter((row) => row.autoAdded && calendar.dayKey(row.createdAt) === today);
  const waitingMinor = sumInCurrency(waiting, currency);
  const rows = [
    ...auto.map((row) => ({ id: row.id, name: row.merchant ?? row.description ?? 'Transaction', categoryId: row.categoryId, walletId: row.walletId, amountMinor: row.amountMinor, currency: row.currency, auto: true })),
    ...waiting.map((each) => ({ id: each.id, name: captureName(each), categoryId: each.categoryId, walletId: each.walletId, amountMinor: each.amountMinor ?? 0, currency: each.currency, auto: false })),
  ].slice(0, CAUGHT_SHOWN);

  return (
    <section className="card today-sheet" aria-label="Moni caught today">
      <div className="today-sheet-head" data-block="today-sheet-head">
        <h2 className="caps">Moni caught today</h2>
        {waiting.length > 0 && <span className="meta num">{formatMoney(waitingMinor, currency)} waiting</span>}
      </div>
      {rows.length === 0 ? (
        <p className="meta">Nothing caught yet today.</p>
      ) : (
        <ul className="today-caught">
          {rows.map((row) => {
            const category = row.categoryId ? projection.categoriesById[row.categoryId] : undefined;
            return (
              <li key={row.id} className="today-caught-row" data-block="today-caught-row">
                {row.auto ? <Bubble icon={category?.icon} color={category?.color} size={40} /> : <Bubble icon="bell-outline" color={null} size={40} dashed />}
                <span className="row-text">
                  <b>{row.name}</b>
                  <span className="meta">
                    <span className="today-tag" data-tone={row.auto ? 'auto' : 'review'}>
                      {row.auto ? 'Auto' : 'To review'}
                    </span>
                    {[row.auto ? category?.name : null, row.walletId ? walletNames[row.walletId] : null].filter(Boolean).join(', ')}
                  </span>
                </span>
                <span className="num today-amount">{formatMoney(row.auto ? -Number(row.amountMinor) : Number(row.amountMinor), row.currency)}</span>
              </li>
            );
          })}
        </ul>
      )}
      {waiting.length > 0 ? (
        <Link href={reviewHref()} className="btn btn-ink today-done press" data-block="today-done">
          Review {waiting.length}
        </Link>
      ) : (
        <Link href="/home" className="btn btn-ink today-done press" data-block="today-done">
          Done
        </Link>
      )}
    </section>
  );
}

/** OB-C4: "Anything else today?" with up to four one-tap guesses, the typed add, and Done. */
function Guesses({ ledger, today, onType }: { ledger: Ledger; today: string; onType: () => void }) {
  const { transactions, moneyRows, currency, calendar, projection, userId } = ledger;
  // Taken once, so a guess just added keeps its tick instead of leaving the grid.
  const [guesses] = useState<HabitGuess[]>(() =>
    habitGuesses({ transactions, overrides: moneyRows.overrides, day: today, currency, calendar, limit: 4 }),
  );
  const [added, setAdded] = useState<Record<string, string>>({});

  const add = (guess: HabitGuess) => {
    if (added[guess.key]) return;
    const plan = planTransaction(
      { walletId: guess.walletId, amountMinor: guess.amountMinor, type: 'expense', categoryId: guess.categoryId, merchant: guess.label, transactionDate: new Date().toISOString() },
      'manual',
      projection,
      planContext(userId),
    );
    const saved = commit(plan, `${guess.label} added`, undefined, () =>
      setAdded((current) => {
        const next = { ...current };
        delete next[guess.key];
        return next;
      }),
    );
    if (saved) setAdded((current) => ({ ...current, [guess.key]: saved.result.id }));
  };

  return (
    <section className="card today-sheet" aria-label="Anything else today?">
      <h2 className="caps">Anything else today?</h2>
      {guesses.length > 0 && (
        <ul className="today-guesses">
          {guesses.map((guess) => {
            const category = guess.categoryId ? projection.categoriesById[guess.categoryId] : undefined;
            const done = Boolean(added[guess.key]);
            return (
              <li key={guess.key}>
                <button
                  type="button"
                  className="today-guess press"
                  data-done={done || undefined}
                  aria-pressed={done}
                  aria-label={`${guess.label}, about ${guessAmount(guess)}${done ? ', added' : ''}`}
                  onClick={() => add(guess)}
                >
                  {done ? (
                    <span className="today-guess-tick">
                      <Icon name="check" size={20} />
                    </span>
                  ) : (
                    <Bubble icon={category?.icon} color={category?.color} size={36} />
                  )}
                  <span className="row-text">
                    <b>{guess.label}</b>
                    <span className="meta">about {guessAmount(guess)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <button type="button" className="ask-box press" onClick={onType}>
        <AskMoniMark size={26} id="today-ask" />
        Type what you spent
      </button>
      <Link href="/home" className="btn btn-ink today-done press">
        Done
      </Link>
    </section>
  );
}
