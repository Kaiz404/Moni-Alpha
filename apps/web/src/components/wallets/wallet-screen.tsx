'use client';

import {
  amountDraft,
  balanceIndex,
  correctBalance,
  formChanged,
  formatMoney,
  formatSignedMoney,
  merchantName,
  parseTypedAmount,
  planCheckIn,
  planWalletDelete,
  planWalletEdit,
  transactionRow,
  waitingLine,
  walletColour,
  walletInk,
  walletTint,
  WALLET_TYPES,
  type FinanceWallet,
} from '@repo/core';
import { useDiscardGuard } from '@/components/use-discard-guard';
import type { MinorAmount } from '@repo/types';
import { moveDefaultWallet } from '@repo/data';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { AmountInput } from '@/components/controls/amount-input';
import { PhoneField } from '@/components/home/home-field';
import { Icon } from '@/components/icon';
import { Bubble, Glyph } from '@/components/ledger/glyph';
import { WalletBadge } from '@/components/wallets/wallet-badge';
import { SidePanel } from '@/components/ledger/side-panel';
import { FromTo } from '@/components/ledger/from-to';
import { TxnRow } from '@/components/ledger/txn-row';
import { useQueryParams, useStepBack } from '@/components/ledger/use-query-param';
import { Page } from '@/components/shell/page';
import { useShellApi } from '@/components/shell/shell-context';
import { Block } from '@/components/states/skeleton';
import { commit, planContext } from '@/lib/ledger/commit';
import { rowDay } from '@/lib/ledger/format';
import { ScreenLoadError } from '@/components/states/load-error';
import { loadState } from '@/lib/ledger/load-state';
import { useLedger, type Ledger } from '@/lib/ledger/use-ledger';
import { moniStore } from '@/lib/moni-store';
import { useScreenKeys } from '@/lib/screen-keys';
import { BalanceCard } from './balance-card';
import { editWalletDraft, typeIcon, WalletForm, type WalletDraft } from './wallet-form';
import { FinishLayer } from './wallet-finish';
import '@/components/ledger/ledger.css';
import '@/components/ledger/table-pane.css';
import './wallets.css';

const PAGE_SIZE = 25;

function Frame({ actions, children }: { actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Page title="Wallet" crumb={{ label: 'Wallets', href: '/home/wallets' }} phone="pushed" back="/home/wallets" actions={actions}>
      {children}
    </Page>
  );
}

/** A wallet's page (V2H-WalletDetail on the web): its balance and Edit amount, the chart, its transactions. */
export function WalletScreen({ id }: { id: string }) {
  const ledger = useLedger();
  const wallet = ledger.wallets.find((item) => item.id === id);
  const state = loadState(ledger, ['wallets', 'transactions'], false);
  if (state === 'failed') {
    return (
      <Frame>
        <ScreenLoadError label="Wallet" what="this wallet" />
      </Frame>
    );
  }
  if (state === 'loading') return <WalletBlocks ledger={ledger} />;
  if (!wallet) {
    return (
      <Frame>
        <section className="card empty wallet-gone">
          <span className="tile-empty-icon">
            <Glyph name="wallet-outline" size={22} />
          </span>
          <h2 className="empty-title">This wallet isn&apos;t here any more</h2>
          <p className="empty-line">It may have been deleted on another device.</p>
          <Link href="/home/wallets" className="btn btn-ink press">
            All wallets
          </Link>
        </section>
      </Frame>
    );
  }
  return <WalletLoaded ledger={ledger} wallet={wallet} />;
}

/**
 * A wallet's first load (W2-States): Delete and Edit amount wait disabled, Edit wallet opens its pane once the row lands, the hero waits on the card ground until
 * the wallet's own colour is known, the chart draws its grid and dates, and the transactions wait in blocks.
 */
function WalletBlocks({ ledger }: { ledger: Ledger }) {
  const [, setParams] = useQueryParams();
  return (
    <Frame
      actions={
        <>
          <button type="button" className="btn btn-out press" onClick={() => setParams({ edit: 'wallet' }, 'push')}>
            <Glyph name="pencil-outline" size={18} />
            Edit wallet
          </button>
          <button type="button" className="round-btn press" aria-label="Delete wallet" disabled>
            <Glyph name="delete-outline" size={20} />
          </button>
        </>
      }
    >
      <div className="ledger" data-screen="wallet" aria-busy="true">
        <div className="ledger-main">
          <section className="wallet-hero" data-wait aria-label="Wallet">
            <div className="wallet-hero-top">
              <Block shape="box" w={48} h={48} style={{ borderRadius: 14 }} />
              <span className="row-text">
                <span className="wallet-hero-name">
                  <Block w={150} h={18} />
                </span>
                <span className="meta">
                  <Block w={110} h={12} />
                </span>
              </span>
            </div>
            <div className="wallet-hero-balance">
              <span className="balance-total num">
                <Block w={170} h={30} />
              </span>
              <button type="button" className="btn wallet-hero-edit press" disabled>
                <Glyph name="pencil-outline" size={18} />
                Edit amount
              </button>
            </div>
          </section>
          <BalanceCard rangePref="wallet_range" ledger={ledger} index={null} series="total" currency={ledger.currency} label="Balance" head={<span className="caps">Balance</span>} />
          <section className="card wallet-transactions" aria-label="Transactions">
            <div className="section-head">
              <h2 className="card-title">Transactions</h2>
            </div>
            <div className="wallet-txns">
              {[132, 96, 148, 110, 124].map((width, index) => (
                <span key={index} className="txn-row">
                  <Block shape="circle" h={42} />
                  <span className="row-text">
                    <span className="row-title">
                      <Block w={width} h={14} />
                    </span>
                    <span className="row-meta">
                      <Block w={width + 30} h={12} />
                    </span>
                  </span>
                  <span className="num txn-amount">
                    <Block w={72} h={15} />
                  </span>
                </span>
              ))}
            </div>
          </section>
        </div>
      </div>
    </Frame>
  );
}

function WalletLoaded({ ledger, wallet }: { ledger: Ledger; wallet: FinanceWallet }) {
  const { balances, transactions, now, calendar, projection, userId, walletNames, aliases, currency } = ledger;
  const router = useRouter();
  const { run } = useShellApi();
  const [params, setParams] = useQueryParams();
  const editing = params.get('edit') === 'wallet';
  const close = useStepBack(editing, () => setParams({ edit: null }));
  const [draft, setDraft] = useState<WalletDraft>(() => editWalletDraft(wallet));
  const [opened, setOpened] = useState(draft);
  // Edit wallet starts from the wallet as saved each time it opens, by the button or the browser's Forward.
  const [draftFor, setDraftFor] = useState(editing);
  if (draftFor !== editing) {
    setDraftFor(editing);
    if (editing) {
      const fresh = editWalletDraft(wallet);
      setDraft(fresh);
      setOpened(fresh);
    }
  }
  const leave = useDiscardGuard(editing && formChanged(opened, draft), close);
  const [amount, setAmount] = useState<string | null>(params.get('edit') === 'balance' ? '' : null);
  const [confirming, setConfirming] = useState(false);
  const [page, setPage] = useState(1);
  const balanceMinor = balances[wallet.id] ?? (0 as MinorAmount);
  const own = useMemo(() => transactions.filter((transaction) => transaction.walletId === wallet.id || transaction.transferToWalletId === wallet.id), [transactions, wallet.id]);
  const index = useMemo(
    () => balanceIndex({ now, calendar, wallets: [{ id: wallet.id, balanceMinor: Number(balanceMinor), createdAt: wallet.createdAt }], transactions: own }),
    [now, calendar, wallet.id, wallet.createdAt, balanceMinor, own],
  );
  const pages = Math.max(1, Math.ceil(own.length / PAGE_SIZE));
  const shown = own.slice((Math.min(page, pages) - 1) * PAGE_SIZE, Math.min(page, pages) * PAGE_SIZE);
  const waiting = ledger.waiting.filter((proposal) => proposal.walletId === wallet.id && proposal.currency === wallet.currency);
  const typeLabel = WALLET_TYPES.find((option) => option.value === wallet.type)?.label ?? 'Wallet';
  const alertsFrom = wallet.notificationAppLabel ?? (wallet.notificationPackage ? 'your bank app' : null);
  const deleteCount = transactions.filter((transaction) => transaction.walletId === wallet.id).length;
  /** The wallet's own colour, as its Home card wears it: the page's band (#177 decision 5). While
   * Edit wallet is open the band wears the unsaved colour and finish, so a pick shows before Save. */
  const tintName = walletTint(editing ? draft.colourId : wallet.cardStyleId, editing ? draft.type : wallet.type);
  const tint = `var(--color-${tintName})`;
  const finish = editing ? draft.finish : wallet.finish;

  const amountRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (amount !== null) amountRef.current?.focus();
  }, [amount]);

  const saveAmount = () => {
    const typed = parseTypedAmount(amount ?? '', wallet.currency, { signed: true, allowZero: true });
    if (typed === null) return;
    const correction = correctBalance(balanceMinor, typed);
    const saved = commit(
      planCheckIn(wallet.id, correction, projection, planContext(userId)),
      correction ? `Correction ${formatSignedMoney(correction.type, correction.amountMinor, wallet.currency)} added` : 'Balance checked',
    );
    if (saved) {
      setAmount(null);
      if (params.get('edit')) close();
    }
  };
  const startEdit = () => setParams({ edit: 'wallet' }, 'push');
  const saveEdit = () => {
    const colour = walletColour(draft.colourId);
    const saved = commit(
      planWalletEdit(
        wallet.id,
        {
          name: draft.name.trim(),
          type: draft.type,
          color: colour.hex,
          icon: typeIcon(draft.type),
          cardStyleId: colour.id,
          finish: draft.finish,
        },
        projection,
        planContext(userId),
      ),
      'Wallet saved',
    );
    if (saved) close();
  };
  const remove = () => {
    setConfirming(false);
    let cleared: Promise<boolean> | null = null;
    const done = commit(planWalletDelete(wallet.id, projection, planContext(userId)), `${wallet.name} deleted`, undefined, () => {
      void cleared?.then((was) => was && moveDefault(null, wallet.id));
    });
    if (!done) return;
    cleared = moveDefault(wallet.id, null);
    router.push('/home/wallets');
  };

  useScreenKeys((key) => {
    if (key !== 'Escape') return false;
    if (confirming) setConfirming(false);
    else if (editing) leave.ask();
    else if (amount !== null) setAmount(null);
    else return false;
    return true;
  });

  const actions = (
    <>
      <button type="button" className="btn btn-out press" onClick={startEdit}>
        <Glyph name="pencil-outline" size={18} />
        Edit wallet
      </button>
      <button type="button" className="round-btn press" aria-label="Delete wallet" onClick={() => setConfirming(true)}>
        <Glyph name="delete-outline" size={20} />
      </button>
    </>
  );

  return (
    <Frame actions={actions}>
      <PhoneField tint={tint} ink={walletInk(tintName)} finish={finish} />
      <div className="ledger" data-screen="wallet">
        <div className="ledger-main">
          <section className="wallet-hero" aria-label={wallet.name} style={{ '--wallet-tint': tint, '--wallet-ink': `var(--color-${walletInk(tintName)})`, '--finish-colour': tint } as CSSProperties} data-on-field>
            <FinishLayer finish={finish} blobs="hero" />
            <div className="wallet-hero-top">
              <WalletBadge wallet={wallet} size={48} radius={14}>
                <span className="wallet-hero-badge">
                  <Glyph name={wallet.icon ?? typeIcon(wallet.type)} size={24} />
                </span>
              </WalletBadge>
              <span className="row-text">
                <h2 className="wallet-hero-name">{wallet.name}</h2>
                <span className="meta">
                  {typeLabel}, {wallet.currency}
                  {alertsFrom ? `, alerts from ${alertsFrom}` : ''}
                </span>
              </span>
            </div>
            {amount === null ? (
              <div className="wallet-hero-balance">
                <span className="balance-total num" data-balance-minor={balanceMinor}>
                  {formatMoney(balanceMinor, wallet.currency)}
                </span>
                <button type="button" className="btn wallet-hero-edit press" onClick={() => setAmount('')}>
                  <Glyph name="pencil-outline" size={18} />
                  Edit amount
                </button>
              </div>
            ) : (
              <form
                className="wallet-amount"
                onSubmit={(event) => {
                  event.preventDefault();
                  saveAmount();
                }}
              >
                <label className="wallet-input">
                  <span className="label-text">Balance now</span>
                  <AmountInput ref={amountRef} currency={wallet.currency} className="num" value={amount} placeholder={amountDraft(balanceMinor, wallet.currency)} onValue={setAmount} />
                </label>
                <button type="button" className="btn btn-sand press" onClick={() => setAmount(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-ink press" disabled={parseTypedAmount(amount, wallet.currency, { signed: true, allowZero: true }) === null}>
                  Save
                </button>
                <p className="meta wallet-note">
                  <Glyph name="information-outline" size={16} />
                  Moni adds a correction so your history still adds up.
                </p>
              </form>
            )}
          </section>
          {wallet.currency === currency && (
            <BalanceCard rangePref="wallet_range"
              ledger={ledger}
              index={index}
              series={wallet.id}
              currency={wallet.currency}
              label={`${wallet.name} balance`}
              head={<span className="caps">Balance</span>}
            />
          )}
          {waiting.length > 0 && (
            <Link href="/review" className="card wallet-waiting press">
              <Bubble icon="tray-arrow-down" color={null} size={42} glyph={20} />
              <span className="row-text">
                <span className="row-title">
                  {waiting.length} {waiting.length === 1 ? 'capture' : 'captures'} to review
                </span>
                <span className="row-meta-text num">{waitingLine(waiting, wallet.id, wallet.currency)}</span>
              </span>
              <Glyph name="chevron-right" size={20} />
            </Link>
          )}
          <section className="card wallet-transactions" aria-label="Transactions">
            <div className="section-head">
              <h2 className="card-title">Transactions</h2>
              {own.length > 0 && (
                <Link href={`/activity?wallets=${wallet.id}`} className="see-all press" data-only="sidebar rail rail-one-column">
                  Open in Activity
                  <Glyph name="chevron-right" size={18} />
                </Link>
              )}
            </div>
            {own.length === 0 ? (
              <div className="tile-empty wallet-none">
                <span className="tile-empty-icon">
                  <Icon name="receipt-text" size={20} />
                </span>
                <strong>Nothing in this wallet yet</strong>
                <button type="button" className="btn btn-ink press" onClick={() => run({ kind: 'add', mode: 'type', walletId: wallet.id })}>
                  <Icon name="plus" size={20} />
                  Add spending
                </button>
              </div>
            ) : (
              <>
                <div className="wallet-txns">
                  {shown.map((transaction) => {
                    const row = transactionRow({ ...transaction, merchant: merchantName(transaction.merchant, aliases) }, { categoriesById: projection.categoriesById, walletNames });
                    const day = rowDay(row.date, now, calendar);
                    return <TxnRow key={row.id} row={row} href={`/activity/${row.id}`} meta={row.kind === 'transfer' ? <FromTo from={row.wallet} to={row.toWallet} /> : row.debt && !row.category ? day : `${day}, ${row.category ?? 'No category'}`} />;
                  })}
                </div>
                {pages > 1 && (
                  <nav aria-label="Pages" className="pager wallet-pager">
                    <button type="button" className="pg press" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                      <Glyph name="chevron-left" size={20} />
                    </button>
                    {Array.from({ length: pages }, (_, number) => number + 1).map((number) => (
                      <button type="button" key={number} className="pg num press" aria-current={number === Math.min(page, pages) ? 'page' : undefined} onClick={() => setPage(number)}>
                        {number}
                      </button>
                    ))}
                    <button type="button" className="pg press" aria-label="Next page" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                      <Glyph name="chevron-right" size={20} />
                    </button>
                  </nav>
                )}
              </>
            )}
          </section>
        </div>
        <SidePanel name="wallet" label="Edit wallet" back={wallet.name} open={editing} onClose={() => leave.ask()}>
          {editing && <WalletForm editing draft={draft} onDraft={setDraft} onSave={saveEdit} onClose={() => leave.ask()} balanceMinor={balanceMinor} alertsFrom={alertsFrom} linked={wallet} />}
        </SidePanel>
      </div>
      {leave.dialog}
      {confirming && <ConfirmDeleteWallet name={wallet.name} count={deleteCount} onCancel={() => setConfirming(false)} onDelete={remove} />}
    </Frame>
  );
}

/** The default wallet follows a delete and its Undo. */
async function moveDefault(from: string | null, to: string | null): Promise<boolean> {
  const store = moniStore();
  const kept = await moveDefaultWallet(store.supabase, from, to).catch(() => null);
  if (kept) store.profilePreferences$.set(kept);
  return kept !== null;
}

function ConfirmDeleteWallet({ name, count, onCancel, onDelete }: { name: string; count: number; onCancel: () => void; onDelete: () => void }) {
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => cancel.current?.focus(), []);
  return (
    <div className="scrim scrim-center" onMouseDown={(event) => event.target === event.currentTarget && onCancel()}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="delete-wallet-title" className="dialog confirm-dialog motion-pop">
        <h2 id="delete-wallet-title" className="dialog-title">
          Delete {name}?
        </h2>
        <p className="confirm-line">{count === 0 ? 'It has no transactions.' : `Its ${count} ${count === 1 ? 'transaction goes' : 'transactions go'} too, and your totals change.`}</p>
        <div className="confirm-actions">
          <button ref={cancel} type="button" className="btn btn-sand press" onClick={onCancel}>
            Keep it
            <span className="kbd">Esc</span>
          </button>
          <button type="button" className="btn confirm-danger press" onClick={onDelete}>
            <Glyph name="delete-outline" size={18} />
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
