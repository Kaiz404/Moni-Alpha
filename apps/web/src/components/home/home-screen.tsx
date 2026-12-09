'use client';

import { SPEND_PERIODS, categoryLedger, formatMoney, type SpendPeriod } from '@repo/core';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { AskMoniMark } from '@/components/brand';
import { Icon } from '@/components/icon';
import { Glyph } from '@/components/ledger/glyph';
import { Page } from '@/components/shell/page';
import { useShellApi } from '@/components/shell/shell-context';
import {
  DEFAULT_HOME_LAYOUT,
  HOME_CARD_LABELS,
  parseHomeLayout,
  swapCards,
  toggleCard,
  type HomeCard,
  type HomeLayout,
} from '@/lib/home-layout';
import { useLedger, type Ledger, type LedgerPart } from '@/lib/ledger/use-ledger';
import { moniStore } from '@/lib/moni-store';
import { useScreenKeys } from '@/lib/screen-keys';
import { useGuideHolds } from '@/lib/onboarding/guide';
import { RecentCard } from './recent-card';
import { GetAppBanner } from './get-app-banner';
import { NewWalletPanel } from '@/components/wallets/new-wallet-panel';
import { ReviewDrawer } from '@/components/review/review-drawer';
import { ReviewCard } from './review-card';
import { CheckInCard } from '@/components/wallets/check-in-card';
import { NextDaysCard, PlacesCard } from './side-cards';
import { CategoryBarsCard, type CategoryBarsHandle } from './category-bars-card';
import { PanelField, PhoneField } from './home-field';
import { PeriodPicker } from './period-picker';
import { SpentHero } from './spent-hero';
import { WalletStrip } from './wallet-strip';
import './home.css';

const LAYOUT_KEY = 'moni-home-layout';

function readLayout(): HomeLayout {
  try {
    return parseHomeLayout(window.localStorage.getItem(LAYOUT_KEY));
  } catch {
    return DEFAULT_HOME_LAYOUT;
  }
}

function storeLayout(layout: HomeLayout) {
  try {
    window.localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout));
  } catch {
    // Private windows refuse storage; the layout then lasts until the tab closes.
  }
}

/** A swap animates as a view transition (W2-Home: animate every swap); without one it just happens. */
function animated(change: () => void) {
  const start = (document as Document & { startViewTransition?: (update: () => void) => unknown }).startViewTransition;
  if (!start || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
  start.call(document, () => flushSync(change));
}

function greeting(now: Date, zone: string): string {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: 'numeric', hourCycle: 'h23' }).format(now));
  return hour < 12 ? 'Morning' : hour < 18 ? 'Afternoon' : 'Evening';
}

/** "Wednesday, 14 Oct", as the Home header draws it. */
function headerDate(now: Date, zone: string): string {
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, ...options }).format(now);
  return `${part({ weekday: 'long' })}, ${part({ day: 'numeric' })} ${part({ month: 'short' })}`;
}

/** Which part of the ledger each card reads, so one that failed to load says so in its own place. */
const CARD_PART: Record<HomeCard, { part: LedgerPart; what: string }> = {
  review: { part: 'captures', what: 'your captures' },
  recent: { part: 'transactions', what: 'your transactions' },
  next: { part: 'transactions', what: 'your bills' },
  map: { part: 'transactions', what: 'your places' },
};

function cardFor(card: HomeCard, ledger: Ledger): ReactNode {
  if (ledger.failed.includes(CARD_PART[card].part)) return <CardError title={HOME_CARD_LABELS[card]} what={CARD_PART[card].what} />;
  switch (card) {
    case 'review':
      return <ReviewCard ledger={ledger} />;
    case 'recent':
      return <RecentCard ledger={ledger} />;
    case 'next':
      return <NextDaysCard ledger={ledger} />;
    case 'map':
      return <PlacesCard ledger={ledger} />;
  }
}

/**
 * W2-Home under the locked look (#171, #172): the rings hero on the Mint field, the wallet strip, Review,
 * Spent by category, then Recent, Next 14 days and Where you spend in fixed slots that Customise swaps and
 * hides. One tree for every layout: CSS places it. The phone layout reads it top to bottom as the phone's
 * Home does (SX7-21), with the field behind the header, the hero, net worth and the strip; landscape puts
 * the hero in a field panel beside Review.
 */
export function HomeScreen() {
  const ledger = useLedger();
  const { user, run, guide } = useShellApi();
  const guided = useGuideHolds(guide);
  const [period, setPeriod] = useState<SpendPeriod>('today');
  const bars = useRef<CategoryBarsHandle>(null);
  const [editing, setEditing] = useState(false);
  const [layout, setLayout] = useState<HomeLayout>(DEFAULT_HOME_LAYOUT);
  const [dragging, setDragging] = useState<HomeCard | null>(null);
  useEffect(() => setLayout(readLayout()), []);

  const change = (update: (current: HomeLayout) => HomeLayout) =>
    animated(() =>
      setLayout((current) => {
        const next = update(current);
        storeLayout(next);
        return next;
      }),
    );

  useScreenKeys((key) => {
    if (key === 'Escape' && editing) {
      setEditing(false);
      return true;
    }
    return false;
  });

  const { now, transactions, currency, calendar, projection } = ledger;
  // The first wallet sets the main currency, so until then Home's zeros carry no mark.
  const shownCurrency = ledger.wallets.length === 0 && transactions.length === 0 ? '' : currency;
  const spend = useMemo(
    () => categoryLedger({ now, transactions, currency, calendar, categoryIds: Object.keys(projection.categoriesById) }),
    [now, transactions, currency, calendar, projection.categoriesById],
  );
  const zone = ledger.calendar.zone;
  // Until the first transaction Home welcomes the new account and its chart says what will draw there.
  const firstRun = ledger.loaded && ledger.transactions.length === 0;
  const title = editing
    ? 'Customise Home'
    : !ledger.mounted
      ? user.name
      : firstRun
        ? `Welcome to Moni, ${user.name}`
        : `${greeting(ledger.now, zone)}, ${user.name}`;
  const date = ledger.mounted ? headerDate(ledger.now, zone) : '';
  // Unknown until the wallets arrive: a false RM0.00 would read as an empty account.
  const netWorth =
    ledger.loaded && !ledger.failed.includes('wallets')
      ? ledger.wallets.filter((wallet) => wallet.currency === ledger.currency).reduce((sum, wallet) => sum + Number(ledger.balances[wallet.id] ?? 0), 0)
      : null;

  const dropOn = (target: HomeCard) => (event: DragEvent) => {
    event.preventDefault();
    const from = event.dataTransfer.getData('text/plain') as HomeCard;
    setDragging(null);
    if (from && from !== target) change((current) => swapCards(current, from, target));
  };

  return (
    <Page
      title={title}
      sub={editing ? 'Drag a card onto another to swap them. Cards keep their size.' : date}
      phone="home"
      phoneSub={date}
      phoneEnd={!editing && <PeriodPicker label="Spent period" value={period} options={SPEND_PERIODS} onChange={setPeriod} tone="field" />}
      commandText={editing ? null : undefined}
      actions={
        editing ? (
          <>
            <button type="button" className="btn btn-out press" onClick={() => change(() => DEFAULT_HOME_LAYOUT)}>
              <Glyph name="restore" size={20} />
              Reset
            </button>
            <button type="button" className="btn btn-ink press" onClick={() => setEditing(false)}>
              Done
              <span className="kbd kbd-on-ink">Esc</span>
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-out customise-btn press" aria-haspopup="dialog" onClick={() => run({ kind: 'appearance' })} aria-label="Appearance">
              <Glyph name="palette-outline" size={20} />
              <span className="customise-text">Appearance</span>
            </button>
{!guided && (
                          <button type="button" className="btn btn-out customise-btn press" onClick={() => setEditing(true)} aria-label="Customise Home">
              <Glyph name="view-dashboard-edit-outline" size={20} />
              <span className="customise-text">Customise</span>
            </button>
            )}
          </>
        )
      }
    >
      <PhoneField />
      <div className="home" data-editing={editing || undefined} data-loaded={ledger.loaded || undefined} data-guided={guided || undefined}>
        <section aria-label="Spent" className="home-hero home-slot" data-locked={editing || undefined}>
          <PanelField />
          <div className="home-hero-head" data-only="sidebar rail rail-one-column">
            <Link href="/home/today" className="today-link press">
              <Glyph name="calendar-today" size={18} />
              Today&apos;s summary
            </Link>
            <PeriodPicker label="Spent period" value={period} options={SPEND_PERIODS} onChange={setPeriod} tone="field" />
          </div>
          <div data-on-field>
            {ledger.loaded ? (
              <SpentHero
                spend={spend}
                period={period}
                categoriesById={projection.categoriesById}
                currency={shownCurrency}
                onOther={() => bars.current?.showAll(period)}
              />
            ) : (
              <div className="spent-hero" aria-busy="true" aria-label="Spent" />
            )}
          </div>
          <Link href="/home/wallets" className="net-worth-row press" data-on-field>
            Net worth
            <span className="net-worth num" data-net-worth={netWorth ?? undefined} aria-busy={!ledger.loaded || undefined}>
              {netWorth !== null ? formatMoney(netWorth, shownCurrency) : !ledger.loaded && <span className="net-worth-wait" />}
              <Icon name="chevron-right" size={18} />
            </span>
          </Link>
          <Link href="/home/today" className="net-worth-row today-row press" data-on-field data-only="phone">
            Today&apos;s summary
            <Icon name="chevron-right" size={18} />
          </Link>
          {editing && <SlotLock text="Spent stays first" />}
        </section>
        {ledger.loaded && !editing && (
          <div className="home-strip" data-on-field>
            {ledger.failed.includes('wallets') ? <CardError title="Wallets" what="your wallets" /> : <WalletStrip ledger={ledger} />}
          </div>
        )}
        {!guided && <GetAppBanner />}
        <button type="button" className="ask-box press" data-only="phone" data-glow="home.ask" onClick={() => run({ kind: 'ask' })}>
          <AskMoniMark size={26} id="home-ask" />
          Ask or add a transaction
        </button>
        {renderSlot(0)}
        {!guided && (
          <div className="home-slot slot-bars">
            {ledger.failed.includes('transactions') ? (
              <CardError title="Spent by category" what="your spending" />
            ) : ledger.loaded ? (
              <CategoryBarsCard ref={bars} spend={spend} categoriesById={projection.categoriesById} currency={shownCurrency} />
            ) : (
              <LoadingCard title="Spent by category" chart />
            )}
            {editing && <SlotLock text="Spent by category stays here" />}
          </div>
        )}
        <div className="home-grid">{[1, 2, 3].map(renderSlot)}</div>
        {ledger.loaded && !editing && !guided && !ledger.failed.includes('wallets') && <CheckInCard ledger={ledger} only="phone" />}
      </div>
      <ReviewDrawer ledger={ledger} />
      <NewWalletPanel ledger={ledger} back="Home" />
    </Page>
  );

  function renderSlot(index: number) {
    const card = layout.slots[index]!;
    // The guided Home is the hero, the wallets and the Ask box, and Recent once it has a row.
    if (guided && (card !== 'recent' || ledger.transactions.length === 0)) return null;
    const hidden = layout.hidden.includes(card);
    const label = HOME_CARD_LABELS[card];
    return (
      <div
        key={card}
        className={`home-slot slot-${index}`}
        data-slot-card={card}
        data-hidden={hidden || undefined}
        style={{ viewTransitionName: `home-${card}` }}
        onDragOver={editing ? (event) => event.preventDefault() : undefined}
        onDrop={editing ? dropOn(card) : undefined}
      >
        {(!hidden || editing) && (ledger.loaded ? cardFor(card, ledger) : <LoadingCard title={label} />)}
        {editing && (
          <div
            className="slot-edit"
            data-hidden={hidden || undefined}
            data-dragging={dragging === card || undefined}
            draggable
            onDragStart={(event) => {
              event.dataTransfer.setData('text/plain', card);
              event.dataTransfer.effectAllowed = 'move';
              setDragging(card);
            }}
            onDragEnd={() => setDragging(null)}
          >
            <span className="slot-cap">
              <button
                type="button"
                className="slot-grip"
                aria-label={`Move ${label}: arrow keys swap it with the next card`}
                onKeyDown={(event) => {
                  const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
                  const other = layout.slots[(index + step + layout.slots.length) % layout.slots.length];
                  if (!step || !other) return;
                  event.preventDefault();
                  change((current) => swapCards(current, card, other));
                }}
              >
                <Glyph name="drag" size={20} />
              </button>
              <span className="slot-name">{label}</span>
              <button type="button" role="switch" className="slot-switch" aria-checked={!hidden} aria-label={`Show ${label} on Home`} onClick={() => change((current) => toggleCard(current, card))}>
                <span />
              </button>
              <span className="slot-state">{hidden ? 'Hidden' : 'Shown'}</span>
            </span>
          </div>
        )}
      </div>
    );
  }
}

/** Customise's cover over a card that keeps its place. */
function SlotLock({ text }: { text: string }) {
  return (
    <div className="slot-edit slot-edit-locked">
      <span className="slot-lock">
        <Icon name="lock-outline" size={17} />
        {text}
      </span>
    </div>
  );
}

/** A card on a session's first load: its title at once, still Sand blocks where the numbers will be. */
function LoadingCard({ title, chart = false }: { title: string; chart?: boolean }) {
  return (
    <section className="card card-loading" aria-busy="true" aria-label={title}>
      <h2 className={chart ? 'caps' : 'card-title'}>{title}</h2>
      <span className="block" style={{ width: '42%', height: chart ? 34 : 22 }} />
      <span className="block" style={{ flex: '1 1 auto', minHeight: 40 }} />
      {!chart && <span className="block" style={{ width: '64%', height: 18 }} />}
    </section>
  );
}

/**
 * W2-States, Couldn't load: the card that failed says so and the rest of Home stays. No cat, because it
 * holds data. Moni tries again when the window regains focus, and Try again does it now.
 */
function CardError({ title, what }: { title: string; what: string }) {
  useEffect(() => {
    const retry = () => void moniStore().enableStoreSync();
    window.addEventListener('focus', retry);
    return () => window.removeEventListener('focus', retry);
  }, []);
  return (
    <section className="card card-error" aria-label={title} role="alert">
      <h2 className="card-title">{title}</h2>
      <div className="card-error-body">
        <span className="tile-empty-icon">
          <Glyph name="cloud-alert-outline" size={22} />
        </span>
        <b>Couldn&apos;t load {what}</b>
        <span className="meta">The rest of Home is up to date.</span>
        <button type="button" className="btn btn-sand press" onClick={() => void moniStore().enableStoreSync()}>
          <Glyph name="refresh" size={18} />
          Try again
        </button>
      </div>
    </section>
  );
}
