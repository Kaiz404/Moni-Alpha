'use client';

import {
  amountDraft,
  dateLabel,
  formatMoney,
  itemsLabel,
  merchantName,
  planTransactionEdit,
  receiptDetails,
  receiptPath,
  splitForTransaction,
  transactionRow,
  type FinanceTransaction,
  type PaymentBill,
  clockTime,
  parseTypedAmount,
  walletChoices,
} from '@repo/core';
import { ME, type UpdateTransaction } from '@repo/types';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { NewCategoryDialog, newCategoryAction } from '@/components/categories/new-category';
import { AmountInput } from '@/components/controls/amount-input';
import { DateField } from '@/components/controls/date-picker';
import { Select } from '@/components/controls/select';
import { Icon } from '@/components/icon';
import { Block } from '@/components/states/skeleton';
import { FromTo } from '@/components/ledger/from-to';
import { Bubble, Glyph } from '@/components/ledger/glyph';
import { ReceiptRow } from '@/components/receipt/receipt-row';
import { ReceiptUpload } from '@/components/receipt/receipt-upload';
import { openSplit, SplitChoice } from '@/components/split';
import { Face } from '@/components/split/faces';
import { splitByChat } from '@/lib/chat-agent';
import { categoryChoices, suggestedCategories } from '@/lib/category-pick';
import { splittable } from '@/lib/split';
import { commit, planContext } from '@/lib/ledger/commit';
import { SOURCE_ICONS, SOURCE_LABELS, rowAmount, sourceOf } from '@/lib/ledger/format';
import type { Ledger } from '@/lib/ledger/use-ledger';

/**
 * A transaction in the side panel (W2-Activity, #106): J and K move, each value is a chip with its popover, merchant
 * and amount edit in place, Delete is the trash at the top right. In the phone layout it is the pushed Transaction page.
 */
export function DetailPane({
  ledger,
  transaction,
  bill,
  onClose,
  onDelete,
  onMakeBill,
  onChanged,
}: {
  ledger: Ledger;
  transaction: FinanceTransaction;
  /** Whether it is one of the bills, or could become one (#153). */
  bill: PaymentBill | null;
  onClose: () => void;
  /** Asks to confirm, then deletes (W2-Parts). */
  onDelete: () => void;
  onMakeBill: () => void;
  /** Whether a value being edited in place holds typing not yet saved. */
  onChanged: (changed: boolean) => void;
}) {
  const { projection, walletNames, aliases, calendar, now, userId, wallets } = ledger;
  const [editing, setEditing] = useState<'merchant' | 'amount' | 'note' | null>(null);
  const [draft, setDraft] = useState('');
  const [openedDraft, setOpenedDraft] = useState('');
  const changed = editing !== null && draft !== openedDraft;
  useEffect(() => onChanged(changed), [changed, onChanged]);
  useEffect(() => () => onChanged(false), [onChanged]);
  const [creating, setCreating] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const splitButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    setEditing(null);
    setCreating(false);
    setChoosing(false);
  }, [transaction.id]);

  const row = transactionRow({ ...transaction, merchant: merchantName(transaction.merchant, aliases) }, { categoriesById: projection.categoriesById, walletNames });
  const amount = rowAmount(row);
  const source = sourceOf(transaction.metadata);
  const alert = transaction.metadata.alert as { text?: string } | undefined;
  const linked = transaction.debtActivityId !== null;
  const split = splitForTransaction(projection, transaction.id);
  const canSplit = splittable([transaction], userId).length === 1;
  const myShare = split && transaction.myShareMinor !== null ? rowAmount({ kind: 'expense', amountMinor: transaction.myShareMinor, currency: transaction.currency }) : null;
  const shares = split?.plan?.perSource.find((source) => source.transactionId === transaction.id)?.shares ?? {};
  const owing = split ? split.split.definition.people.filter((person) => person.key !== ME && (shares[person.key] ?? 0) > 0) : [];
  const debtOf = (name: string) => split?.debts.find((debt) => debt.counterpartyName.trim().toLowerCase() === name.trim().toLowerCase());
  const receipt = receiptDetails(transaction);
  // The change's toast says it saved, with Undo, in the one bottom-left slot (#103); the field shows no note of its own.
  const save = (data: UpdateTransaction, done: string) => {
    setEditing(null);
    commit(planTransactionEdit(transaction.id, data, projection, planContext(userId)), done);
  };
  const kind = transaction.type === 'income' ? 'income' : 'expense';
  const categories = categoryChoices(ledger, kind);
  const suggested = transaction.categoryId
    ? []
    : suggestedCategories(ledger, { type: transaction.type, merchant: transaction.merchant, text: transaction.description, sourceApp: null, categoryHint: null });

  const inPlace = (kind: 'merchant' | 'amount', initial: string) => {
    setDraft(initial);
    setOpenedDraft(initial);
    setEditing(kind);
  };
  const commitDraft = () => {
    if (editing === 'merchant' && draft.trim()) save({ merchant: draft.trim() }, 'Name saved');
    else if (editing === 'amount') {
      if (draft === amountDraft(transaction.amountMinor, transaction.currency)) return setEditing(null);
      const minor = parseTypedAmount(draft, transaction.currency);
      if (minor !== null) save({ amountMinor: minor }, 'Amount saved');
    } else if (editing === 'note') save({ notes: draft.trim() || null }, 'Note saved');
  };
  const escape = (event: React.KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    setEditing(null);
  };
  const editor = (label: string, className: string) => (
    <form
      className={`in-place ${className}`}
      onSubmit={(event) => {
        event.preventDefault();
        commitDraft();
      }}
    >
      {editing === 'amount' ? (
        <AmountInput currency={transaction.currency} aria-label={label} autoFocus value={draft} onValue={setDraft} onKeyDown={escape} />
      ) : (
        <input aria-label={label} autoFocus value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={escape} />
      )}
      <button type="button" className="icon-round press" aria-label="Cancel" onClick={() => setEditing(null)}>
        <Icon name="close" size={18} />
      </button>
      <button type="submit" className="icon-round icon-round-ink press" aria-label="Save">
        <Icon name="check" size={18} />
      </button>
    </form>
  );

  return (
    <>
      <div className="pane-top" data-only="phone">
        <button type="button" className="icon-round icon-round-line press" aria-label="Back" data-only="phone" onClick={onClose}>
          <Icon name="chevron-left" size={22} />
        </button>
        <span className="pane-top-title" data-only="phone">
          Transaction
        </span>
        {linked ? null : (
          <button type="button" className="icon-round icon-round-line press" aria-label="Delete transaction" data-only="phone" onClick={onDelete}>
            <Icon name="delete-outline" size={22} />
          </button>
        )}
      </div>
      <div key={transaction.id} className="pane-content rise">
        <div className="pane-title-row" data-block="pane-title-row">
          <Bubble icon={row.icon} color={row.color} size={48} glyph={22} />
          <div className="pane-titles">
            {editing === 'merchant' ? (
              editor('Merchant name', 'in-place-name')
            ) : (
              <span className="pane-name-line">
                <span className="pane-name" onClick={() => !linked && inPlace('merchant', row.title)}>
                  {row.title}
                </span>
                {!linked && (
                  <button type="button" className="pencil press" aria-label="Edit merchant name" onClick={() => inPlace('merchant', row.title)}>
                    <Glyph name="pencil-outline" size={16} />
                  </button>
                )}
              </span>
            )}
            <span className="meta">
              {dateLabel(calendar.dayKey(transaction.transactionDate), calendar.dayKey(now))} at {clockTime(transaction.transactionDate, calendar)}
              {transaction.merchant && row.title !== transaction.merchant ? `, alert says ${transaction.merchant}` : ''}
            </span>
          </div>
        </div>
        {editing === 'amount' ? (
          editor('Amount', 'in-place-amount')
        ) : (
          <div className="pane-amount-row" data-block="pane-amount-row">
            <span className="pane-amount num" data-tone={amount.tone}>
              {(myShare ?? amount).text}
            </span>
            {!linked && (
              <button type="button" className="pencil press" aria-label="Edit amount" onClick={() => inPlace('amount', amountDraft(transaction.amountMinor, transaction.currency))}>
                <Glyph name="pencil-outline" size={16} />
              </button>
            )}
          </div>
        )}
        {myShare && <span className="meta pane-share">Your share of {formatMoney(transaction.amountMinor, transaction.currency)}</span>}
        <dl className="pane-fields">
          {transaction.type !== 'transfer' && (
            <div className="pane-field" data-block="pane-field">
              <dt>Category</dt>
              <dd>
                <Select
                  label="Category"
                  className="field-chip press"
                  disabled={linked}
                  value={transaction.categoryId}
                  text={row.category ?? 'Pick a category'}
                  lead={<Bubble icon={row.icon} color={row.color} size={26} glyph={15} />}
                  listClassName="pane-pop"
                  options={categories.map((category) => ({ value: category.id, label: category.name, lead: <Bubble icon={category.icon} color={category.color} size={26} glyph={14} /> }))}
                  suggested={suggested}
                  action={newCategoryAction(() => setCreating(true))}
                  onChange={(id) => save({ categoryId: id }, `Moved to ${projection.categoriesById[id]?.name ?? 'that category'}`)}
                />
                {creating && (
                  <NewCategoryDialog
                    ledger={ledger}
                    type={kind}
                    onClose={(made) => {
                      setCreating(false);
                      if (made) save({ categoryId: made.id }, `Moved to ${made.name}`);
                    }}
                  />
                )}
              </dd>
            </div>
          )}
          <div className="pane-field" data-block="pane-field">
            <dt>Wallet</dt>
            <dd>
              <Select
                label="Wallet"
                className="field-chip press"
                disabled={linked}
                value={transaction.walletId}
                listClassName="pane-pop"
                text={row.kind === 'transfer' ? <FromTo from={row.wallet} to={row.toWallet} /> : row.wallet}
                triggerLabel={row.kind === 'transfer' ? `Wallet: ${row.wallet} to ${row.toWallet}` : undefined}
                options={walletChoices(wallets, ledger.currency, { lockedTo: row.kind === 'transfer' || transaction.splitId ? transaction.currency : null })
                  .map((wallet) => ({
                    value: wallet.id,
                    label: wallet.name,
                    lead: <Bubble mdi icon={wallet.icon} color={wallet.color} size={26} glyph={14} />,
                  }))}
                onChange={(id) => save({ walletId: id }, `Moved to ${walletNames[id] ?? 'that wallet'}`)}
              />
            </dd>
          </div>
          {transaction.type !== 'transfer' && (
            <div className="pane-field" data-block="pane-field">
              <dt>Type</dt>
              <dd>
                <Select
                  label="Type"
                  className="field-chip press"
                  disabled={linked}
                  value={transaction.type}
                  lead={
                    <span className="mini-bubble">
                      <Glyph name="swap-vertical" size={15} />
                    </span>
                  }
                  options={[
                    { value: 'expense', label: 'Expense' },
                    { value: 'income', label: 'Income' },
                  ]}
                  onChange={(type) => save({ type, categoryId: null }, type === 'income' ? 'Now income' : 'Now an expense')}
                />
              </dd>
            </div>
          )}
          <div className="pane-field" data-block="pane-field">
            <dt>Date</dt>
            <dd>
              <DateField
                label="Date"
                className="field-chip press"
                disabled={linked}
                value={calendar.dayKey(transaction.transactionDate)}
                today={calendar.dayKey(now)}
                lead={
                  <span className="mini-bubble">
                    <Glyph name="calendar-blank-outline" size={15} />
                  </span>
                }
                onChange={(day) => {
                  const at = new Date(transaction.transactionDate);
                  const shift = calendar.startOfDay(day).getTime() - calendar.startOfDay(calendar.dayKey(at)).getTime();
                  save({ transactionDate: new Date(at.getTime() + shift).toISOString() }, 'Date saved');
                }}
              />
            </dd>
          </div>
          <div className="pane-field" data-block="pane-field">
            <dt>Place</dt>
            <dd className="field-chip field-static">
              <span className="mini-bubble">
                <Glyph name="map-marker-outline" size={15} />
              </span>
              <span className="select-value">{transaction.locationName ?? 'No place'}</span>
            </dd>
          </div>
          <div className="pane-field" data-block="pane-field">
            <dt>Source</dt>
            <dd className="field-chip field-static">
              <span className="mini-bubble">
                <Glyph name={SOURCE_ICONS[source]} size={15} />
              </span>
              <span className="select-value">{SOURCE_LABELS[source]}</span>
            </dd>
          </div>
        </dl>
        {alert?.text && (
          <figure className="pane-alert">
            <figcaption className="caps">{source === 'notification' ? 'Bank alert' : 'Moni read'}</figcaption>
            <blockquote>&ldquo;{alert.text}&rdquo;</blockquote>
          </figure>
        )}
        {owing.length > 0 && (
          <section className="pane-owes" aria-label="Owes you">
            <span className="caps">Owes you</span>
            {owing.map((person) => {
              const debt = debtOf(person.name);
              const inner = (
                <>
                  <Face people={split!.split.definition.people} person={person} size={32} />
                  <span className="pane-owes-name">{person.name}</span>
                  <b className="num">{formatMoney(shares[person.key]!, transaction.currency)}</b>
                  {debt && <Glyph name="chevron-right" size={18} />}
                </>
              );
              return debt ? (
                <Link key={person.key} href={`/debts?person=${debt.id}`} className="pane-owes-row press">
                  {inner}
                </Link>
              ) : (
                <span key={person.key} className="pane-owes-row">
                  {inner}
                </span>
              );
            })}
          </section>
        )}
        {receiptPath(transaction.receiptImageUrl) !== null ? (
          <ReceiptRow stored={transaction.receiptImageUrl} name={row.title} items={receipt?.lines.length ?? null} />
        ) : receipt ? (
          <div className="receipt-row">
            <span className="receipt-thumb">
              <Glyph name="receipt-text-outline" size={20} />
            </span>
            <span className="receipt-row-text">
              <b>Receipt</b>
              <span>{itemsLabel(receipt.lines.length)}</span>
            </span>
          </div>
        ) : transaction.type === 'expense' && !linked ? (
          <ReceiptUpload ledger={ledger} transaction={transaction} look="row" />
        ) : null}
        {bill?.kind === 'bill' ? (
          <Link href="/budget" className="pane-note pane-bill press">
            <Glyph name="repeat" size={20} />
            {bill.once ? 'One-time bill' : 'Monthly bill'}
            <Glyph name="chevron-right" size={18} />
          </Link>
        ) : bill && !linked ? (
          <button type="button" className="pane-note pane-bill press" onClick={onMakeBill}>
            <Glyph name="repeat" size={20} />
            Make it a bill
            <Glyph name="chevron-right" size={18} />
          </button>
        ) : null}
        {editing === 'note' ? (
          editor('Note', 'in-place-note')
        ) : (
          <button type="button" className="pane-note press" onClick={() => (setDraft(transaction.notes ?? ''), setOpenedDraft(transaction.notes ?? ''), setEditing('note'))}>
            <Glyph name="note-text-outline" size={20} />
            {transaction.notes ?? 'Add a note'}
          </button>
        )}
        {linked && <p className="meta pane-linked">This row belongs to a debt. Change it on Debts.</p>}
        {split ? (
          <div className="split-foot">
            <button
              type="button"
              className="btn btn-sand btn-lg press"
              onClick={() => openSplit([transaction.id, ...split.split.definition.sources.map((source) => source.transactionId).filter((id) => id !== transaction.id)])}
            >
              Edit split
            </button>
          </div>
        ) : canSplit ? (
          <div className="split-foot">
            <button
              ref={splitButton}
              type="button"
              className="btn btn-ink btn-lg press"
              aria-haspopup={splitByChat() ? 'menu' : undefined}
              aria-expanded={splitByChat() ? choosing : undefined}
              onClick={() => (splitByChat() ? setChoosing(!choosing) : openSplit([transaction.id]))}
            >
              <Glyph name="account-multiple-outline" size={20} />
              Split
            </button>
            {choosing && (
              <SplitChoice anchor={splitButton} billIds={[transaction.id]} title={`Split ${formatMoney(transaction.amountMinor, transaction.currency)}`} side="top" onClose={() => setChoosing(false)} />
            )}
          </div>
        ) : null}
      </div>
    </>
  );
}

const PANE_FIELDS = ['Category', 'Wallet', 'Type', 'Date', 'Place', 'Source'] as const;

/** W2-States' pane_sk: a transaction opened by its link before the first pull lands, its labels real and its values blocks. */
export function DetailPaneLoading({ onClose }: { onClose: () => void }) {
  return (
    <>
      <div className="pane-top" data-only="phone">
        <button type="button" className="icon-round icon-round-line press" aria-label="Back" data-only="phone" onClick={onClose}>
          <Icon name="chevron-left" size={22} />
        </button>
        <span className="pane-top-title" data-only="phone">
          Transaction
        </span>
        <button type="button" className="icon-round icon-round-line" aria-label="Delete transaction" data-only="phone" disabled>
          <Icon name="delete-outline" size={22} />
        </button>
      </div>
      <div className="pane-content" aria-busy="true">
        <div className="pane-title-row" data-block="pane-title-row">
          <Block shape="circle" h={48} />
          <div className="pane-titles pane-titles-loading">
            <Block w={110} h={18} />
            <Block w={180} h={10} />
          </div>
        </div>
        <div className="pane-amount-row pane-amount-loading" data-block="pane-amount-row">
          <Block w={190} h={36} />
        </div>
        <dl className="pane-fields">
          {PANE_FIELDS.map((label) => (
            <div key={label} className="pane-field" data-block="pane-field">
              <dt>{label}</dt>
              <dd>
                <Block h={38} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </>
  );
}
