'use client';

import {
  amountDraft,
  amountsLeft,
  dateLabel,
  definitionOf,
  formatMoney,
  holdersOf,
  methodLine,
  itemsFoot,
  merchantName,
  previewSplit,
  receiptDetails,
  splitForTransaction,
  splitReducer,
  startDraft,
  transactionRow,
  type BillDraft,
  type FinanceTransaction,
  type SplitAction,
  type SplitDraft,
  type SplitMethod,
  type SplitPreview,
} from '@repo/core';
import { ME, type SplitDefinition, type SplitPerson } from '@repo/types';
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AmountInput } from '@/components/controls/amount-input';
import { Floating } from '@/components/controls/floating';
import { useDebts } from '@/components/debts/use-debts';
import { Icon } from '@/components/icon';
import { Bubble, Glyph } from '@/components/ledger/glyph';
import { ReceiptUpload } from '@/components/receipt/receipt-upload';
import { clockTime } from '@/lib/ledger/format';
import { editSplit, recordSplit } from '@/lib/ledger/splits';
import type { Ledger } from '@/lib/ledger/use-ledger';
import { parseAmountDraft } from '@/lib/budget-view';
import { recordBlocker } from '@/lib/split';
import { Face, FaceStack } from './faces';
import './split.css';

const METHODS: { value: SplitMethod; label: string }[] = [
  { value: 'evenly', label: 'Evenly' },
  { value: 'amounts', label: 'Amounts' },
  { value: 'items', label: 'Items' },
];

/**
 * Split it yourself (#209, #211, #215; boards A1 to A5 and C4) in the transaction's side panel, where the detail
 * was: the people with Add, Evenly, Amounts or Items for one bill, or one row a bill for several, and Your share
 * with Record pinned at the foot. A bill already split opens its split to edit.
 */
export function SplitView({
  ledger,
  billIds,
  definition,
  onDone,
  onBack,
}: {
  ledger: Ledger;
  billIds: readonly string[];
  /** A draft from Moni chat's Edit; else the stored split, else Me alone. */
  definition?: SplitDefinition;
  onDone: () => void;
  onBack: () => void;
}) {
  const { projection, currency, userId } = ledger;
  const bills = billIds.map((id) => projection.transactionsById[id]).filter((bill): bill is FinanceTransaction => Boolean(bill));
  const existing = bills[0] ? splitForTransaction(projection, bills[0].id) : null;
  const [draft, dispatch] = useReducer(splitReducer, null, () =>
    startDraft(
      bills[0]?.currency ?? currency,
      bills.map((bill) => ({ id: bill.id, totalMinor: bill.amountMinor, receipt: receiptDetails(bill) })),
      definition ?? existing?.split.definition,
    ),
  );
  const [openBill, setOpenBill] = useState<string | null>(bills.length === 1 ? (bills[0]?.id ?? null) : null);
  const preview = previewSplit(draft);
  const plan = preview.recordable ? preview : null;
  const blocker = recordBlocker(draft);
  const money = (minor: number) => formatMoney(minor, draft.currency);
  const shown = draft.bills.find((bill) => bill.transactionId === openBill) ?? null;

  const record = () => {
    const made = definitionOf(draft);
    if (!made || !plan) return;
    const saved = existing ? editSplit(userId, existing.split.id, made) : recordSplit(userId, made);
    if (saved) onDone();
  };

  if (!bills.length) return null;
  return (
    <div className="detail-body split-view" role="form" aria-label="Split">
      <div className="pane-top" data-only="phone">
        <button type="button" className="icon-round icon-round-line press" aria-label="Back" onClick={onBack}>
          <Icon name="chevron-left" size={22} />
        </button>
        <span className="pane-top-title">Split</span>
      </div>
      <h2 className="detail-name" data-only="sidebar rail rail-one-column">
        Split
      </h2>
      {shown && bills.length > 1 && (
        <button type="button" className="split-up press" onClick={() => (setOpenBill(null), dispatch({ type: 'endTurn' }))}>
          <Glyph name="chevron-left" size={18} />
          {bills.length} bills
        </button>
      )}
      {shown && <BillCard ledger={ledger} bill={bills.find((bill) => bill.id === shown.transactionId)!} />}
      <People
        ledger={ledger}
        draft={draft}
        turn={shown?.method === 'items' && shown.items?.length ? draft.turn : null}
        canTurn={shown?.method === 'items' && Boolean(shown.items?.length)}
        onTurn={(person) => dispatch({ type: 'turn', person })}
        onAdd={(name) => dispatch({ type: 'addPerson', name })}
        onRemove={(person) => dispatch({ type: 'removePerson', person })}
      />
      {shown ? (
        <BillEditor
          key={shown.transactionId}
          ledger={ledger}
          transaction={bills.find((bill) => bill.id === shown.transactionId)!}
          bill={shown}
          draft={draft}
          preview={preview}
          plan={plan}
          dispatch={dispatch}
        />
      ) : (
        <div key="bills" className="split-section rise">
          <span className="caps">{bills.length} bills</span>
          <div className="split-rows">
            {draft.bills.map((bill) => {
              const transaction = bills.find((each) => each.id === bill.transactionId)!;
              const row = transactionRow({ ...transaction, merchant: merchantName(transaction.merchant, ledger.aliases) }, { categoriesById: projection.categoriesById, walletNames: ledger.walletNames });
              return (
                <button key={bill.transactionId} type="button" className="split-row press" onClick={() => setOpenBill(bill.transactionId)}>
                  <Bubble icon={row.icon} color={row.color} size={40} glyph={19} />
                  <span className="split-row-text">
                    <b>{row.title}</b>
                    <span>{methodLine(bill, draft)}</span>
                  </span>
                  <span className="num split-row-amount">{money(bill.totalMinor)}</span>
                  <Glyph name="chevron-right" size={18} />
                </button>
              );
            })}
          </div>
          <Owes people={draft.people} plan={plan} money={money} />
        </div>
      )}
      <div className="split-foot">
        <span className="split-share">
          <span className="meta">{blocker ?? 'Your share'}</span>
          <b className="num">{plan ? money(plan.myShareMinor) : null}</b>
        </span>
        <button type="button" className="btn btn-ink press split-record" disabled={!plan || Boolean(blocker)} onClick={record}>
          Record
        </button>
      </div>
    </div>
  );
}

function BillCard({ ledger, bill }: { ledger: Ledger; bill: FinanceTransaction }) {
  const row = transactionRow({ ...bill, merchant: merchantName(bill.merchant, ledger.aliases) }, { categoriesById: ledger.projection.categoriesById, walletNames: ledger.walletNames });
  return (
    <div className="split-bill">
      <Bubble icon={row.icon} color={row.color} size={44} glyph={21} />
      <span className="split-row-text">
        <b>{row.title}</b>
        <span>
          {dateLabel(ledger.calendar.dayKey(bill.transactionDate), ledger.calendar.dayKey(ledger.now))} at {clockTime(bill.transactionDate, ledger.calendar.zone)}
        </span>
      </span>
      {receiptDetails(bill) && (
        <span className="split-bill-receipt" aria-label="Has a receipt">
          <Glyph name="receipt-text-outline" size={18} />
        </span>
      )}
      <b className="num split-bill-amount">{formatMoney(bill.amountMinor, bill.currency)}</b>
    </div>
  );
}

/** The people strip (A1): a face each, Add for Who was there (A5), and in Items a face starts "<name>'s turn". */
function People({
  ledger,
  draft,
  turn,
  canTurn,
  onTurn,
  onAdd,
  onRemove,
}: {
  ledger: Ledger;
  draft: SplitDraft;
  turn: string | null;
  canTurn: boolean;
  onTurn: (key: string) => void;
  onAdd: (name: string) => void;
  onRemove: (key: string) => void;
}) {
  const add = useRef<HTMLButtonElement>(null);
  const [adding, setAdding] = useState(false);
  const alone = draft.people.length < 2;
  // With Me alone there is nothing to split yet, so Who was there opens once the panel has slid in.
  useEffect(() => {
    if (!alone) return;
    const timer = window.setTimeout(() => setAdding(true), 320);
    return () => window.clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="split-people" role="group" aria-label="Who was there">
      {draft.people.map((person) =>
        canTurn ? (
          <button
            key={person.key}
            type="button"
            className="split-person press"
            aria-pressed={turn === person.key}
            aria-label={turn === person.key ? `Finish ${person.name}'s turn` : `${person.name}'s turn`}
            onClick={() => onTurn(person.key)}
          >
            <Face people={draft.people} person={person} />
            <span>{person.name}</span>
          </button>
        ) : (
          <span key={person.key} className="split-person">
            <Face people={draft.people} person={person} />
            <span>{person.name}</span>
          </span>
        ),
      )}
      <button ref={add} type="button" className="split-person press" aria-haspopup="dialog" aria-expanded={adding} onClick={() => setAdding(!adding)}>
        <span className="split-face split-face-add" aria-hidden="true">
          <Glyph name="plus" size={22} />
        </span>
        <span>Add</span>
      </button>
      {adding && <WhoWasThere ledger={ledger} anchor={add} draft={draft} onAdd={onAdd} onRemove={onRemove} onClose={() => setAdding(false)} />}
    </div>
  );
}

/** A5: a name field, then names from your debts with ticks; ticking adds someone, unticking takes them out. */
function WhoWasThere({
  ledger,
  anchor,
  draft,
  onAdd,
  onRemove,
  onClose,
}: {
  ledger: Ledger;
  anchor: { readonly current: HTMLElement | null };
  draft: SplitDraft;
  onAdd: (name: string) => void;
  onRemove: (key: string) => void;
  onClose: () => void;
}) {
  const { allLines } = useDebts(ledger);
  const [name, setName] = useState('');
  const known = useMemo(() => {
    const byName = new Map<string, { name: string; owesMinor: number }>();
    for (const line of allLines) {
      const label = line.debt.counterpartyName.trim();
      const key = label.toLowerCase();
      const owes = line.state === 'open' && line.debt.direction === 'owed_to_me' && line.debt.currency === draft.currency ? line.balanceMinor : 0;
      byName.set(key, { name: byName.get(key)?.name ?? label, owesMinor: (byName.get(key)?.owesMinor ?? 0) + owes });
    }
    return [...byName.values()];
  }, [allLines, draft.currency]);
  const others = draft.people.filter((person) => person.key !== ME);
  const rows = [
    ...others.map((person) => ({ name: person.name, person: person as SplitPerson | undefined })),
    ...known.filter((each) => !others.some((person) => person.name.toLowerCase() === each.name.toLowerCase())).map((each) => ({ name: each.name, person: undefined })),
  ];
  const owes = (label: string) => known.find((each) => each.name.toLowerCase() === label.toLowerCase())?.owesMinor ?? 0;
  const submit = () => {
    if (!name.trim()) return onClose();
    onAdd(name);
    setName('');
  };
  return (
    <Floating anchor={anchor} role="dialog" label="Who was there?" side="bottom" className="split-pop" onClose={onClose}>
      <h3 className="split-pop-title">Who was there?</h3>
      <input
        className="split-name"
        placeholder="Add a name"
        aria-label="Add a name"
        value={name}
        maxLength={120}
        autoFocus
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          submit();
        }}
      />
      {rows.length > 0 && (
        <div className="split-pop-rows">
          {rows.map((row) => (
            <button
              key={row.name}
              type="button"
              role="menuitemcheckbox"
              aria-checked={Boolean(row.person)}
              className="popover-row"
              onClick={() => (row.person ? onRemove(row.person.key) : onAdd(row.name))}
            >
              {row.person ? <Face people={draft.people} person={row.person} size={30} /> : <span className="split-face split-face-quiet" style={{ width: 30, height: 30, fontSize: 12 }} aria-hidden="true">{row.name.charAt(0).toUpperCase()}</span>}
              <span className="popover-row-text split-pop-name">
                {row.name}
                {owes(row.name) > 0 && <span className="meta">Owes you {formatMoney(owes(row.name), draft.currency)}</span>}
              </span>
              <span className="split-tick" aria-hidden="true">
                {row.person && <Glyph name="check" size={16} />}
              </span>
            </button>
          ))}
        </div>
      )}
      <button type="button" className="btn btn-ink press split-pop-done" onClick={submit}>
        Done
      </button>
    </Floating>
  );
}

function BillEditor({
  ledger,
  transaction,
  bill,
  draft,
  preview,
  plan,
  dispatch,
}: {
  ledger: Ledger;
  transaction: FinanceTransaction;
  bill: BillDraft;
  draft: SplitDraft;
  preview: SplitPreview;
  plan: SplitPreview | null;
  dispatch: (action: SplitAction) => void;
}) {
  const money = (minor: number) => formatMoney(minor, draft.currency);
  const shares = draft.people.length > 1 ? (preview.bills.find((each) => each.transactionId === bill.transactionId)?.shares ?? {}) : {};
  const sharing = holdersOf(bill.evenly, draft);
  return (
    <>
      <div className="seg-tabs split-tabs" role="radiogroup" aria-label="How to split">
        {METHODS.map((method) => (
          <button
            key={method.value}
            type="button"
            role="radio"
            aria-checked={bill.method === method.value}
            onClick={() => dispatch({ type: 'method', bill: bill.transactionId, method: method.value })}
          >
            {method.label}
          </button>
        ))}
      </div>
      <div key={bill.method} className="split-section rise">
        {bill.method === 'evenly' && (
          <div className="split-rows">
            {draft.people.map((person) => {
              const included = sharing.includes(person.key);
              return (
                <button key={person.key} type="button" role="checkbox" aria-checked={included} className="split-row press" onClick={() => dispatch({ type: 'toggleEvenly', bill: bill.transactionId, person: person.key })}>
                  <Face people={draft.people} person={person} size={34} />
                  <span className="split-row-text">
                    <b>{person.name}</b>
                  </span>
                  <span className="split-row-amount">
                    <b className="num">{money(shares[person.key] ?? 0)}</b>
                    <span className="meta">{!included ? 'not in it' : person.key === ME ? 'your share' : 'owes you'}</span>
                  </span>
                  <span className="split-tick" aria-hidden="true">
                    {included && <Glyph name="check" size={16} />}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {bill.method === 'amounts' && (
          <>
            <div className="split-rows">
              {draft.people.map((person) => (
                <label key={person.key} className="split-row">
                  <Face people={draft.people} person={person} size={34} />
                  <span className="split-row-text">
                    <b>{person.name}</b>
                  </span>
                  <PersonAmount
                    label={`${person.name}'s amount`}
                    minor={bill.amounts[person.key] ?? 0}
                    currency={draft.currency}
                    onChange={(amountMinor) => dispatch({ type: 'amount', bill: bill.transactionId, person: person.key, amountMinor })}
                  />
                </label>
              ))}
            </div>
            <div className="split-line split-line-strong">
              <span>Left to split</span>
              <b className="num">{money(amountsLeft(bill))}</b>
            </div>
          </>
        )}
        {bill.method === 'items' && (
          <Items ledger={ledger} transaction={transaction} bill={bill} draft={draft} plan={plan} dispatch={dispatch} />
        )}
      </div>
    </>
  );
}

function Items({
  ledger,
  transaction,
  bill,
  draft,
  plan,
  dispatch,
}: {
  ledger: Ledger;
  transaction: FinanceTransaction;
  bill: BillDraft;
  draft: SplitDraft;
  plan: SplitPreview | null;
  dispatch: (action: SplitAction) => void;
}) {
  const money = (minor: number) => formatMoney(minor, draft.currency);
  const [picking, setPicking] = useState<number | null>(null);
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const turn = draft.turn;
  const turnName = draft.people.find((person) => person.key === turn)?.name;
  const foot = itemsFoot(bill);

  if (!bill.items?.length)
    return (
      <div className="split-no-items">
        <ReceiptUpload
          ledger={ledger}
          transaction={transaction}
          look="big"
          onRead={(receipt) => dispatch({ type: 'receipt', bill: bill.transactionId, receipt })}
          onEvenly={() => dispatch({ type: 'method', bill: bill.transactionId, method: 'evenly' })}
        />
        <NewItem currency={draft.currency} onAdd={(label, amountMinor) => dispatch({ type: 'addItem', bill: bill.transactionId, label, amountMinor })} />
      </div>
    );
  return (
    <>
      {turnName && (
        <div className="split-turn rise" role="status">
          <b>{turnName}&apos;s turn</b>
          <button type="button" className="btn btn-sand press" onClick={() => dispatch({ type: 'endTurn' })}>
            Done
          </button>
        </div>
      )}
      <div className="split-rows">
        {bill.items.map((item, index) => (
          <button
            key={index}
            ref={(element) => {
              rowRefs.current[index] = element;
            }}
            type="button"
            className="split-row split-item press"
            aria-pressed={turn ? Boolean(item.people?.includes(turn)) : undefined}
            aria-haspopup={turn ? undefined : 'dialog'}
            onClick={() => (turn ? dispatch({ type: 'tapItem', bill: bill.transactionId, index }) : setPicking(index))}
          >
            <span className="split-row-text">
              <b>{item.label}</b>
            </span>
            <FaceStack people={draft.people} keys={holdersOf(item.people, draft)} />
            <span className="num split-row-amount">{money(item.amountMinor)}</span>
          </button>
        ))}
      </div>
      {picking !== null && bill.items[picking] && (
        <ItemPicker
          anchor={{ current: rowRefs.current[picking] ?? null }}
          draft={draft}
          bill={bill}
          index={picking}
          dispatch={dispatch}
          onClose={() => setPicking(null)}
        />
      )}
      <NewItem currency={draft.currency} onAdd={(label, amountMinor) => dispatch({ type: 'addItem', bill: bill.transactionId, label, amountMinor })} />
      {foot.extrasMinor !== 0 && (
        <div className="split-line">
          <span>{foot.extrasMinor > 0 ? 'Tax and service, by what each had' : 'Discount, by what each had'}</span>
          <span className="num">{money(Math.abs(foot.extrasMinor))}</span>
        </div>
      )}
      {foot.itemsAddUpMinor !== null && <p className="meta split-quiet">Items add up to {money(foot.itemsAddUpMinor)}</p>}
      {foot.receiptSaysMinor !== null && <p className="meta split-quiet">The receipt says {money(foot.receiptSaysMinor)}</p>}
      <Owes people={draft.people} plan={plan} money={money} />
    </>
  );
}

/** A3: who had an item, its name and amount to fix a misread, and Remove. */
function ItemPicker({
  anchor,
  draft,
  bill,
  index,
  dispatch,
  onClose,
}: {
  anchor: { readonly current: HTMLElement | null };
  draft: SplitDraft;
  bill: BillDraft;
  index: number;
  dispatch: (action: SplitAction) => void;
  onClose: () => void;
}) {
  const item = bill.items![index]!;
  const holders = holdersOf(item.people, draft);
  const [label, setLabel] = useState(item.label);
  const [amount, setAmount] = useState(amountDraft(item.amountMinor, draft.currency));
  const close = () => {
    dispatch({ type: 'editItem', bill: bill.transactionId, index, label, amountMinor: parseAmountDraft(amount) ?? item.amountMinor });
    onClose();
  };
  return (
    <Floating anchor={anchor} role="dialog" label={`Who had ${item.label}`} side="bottom" className="split-pop" onClose={close}>
      <div className="split-item-fields">
        <input aria-label="Item" value={label} maxLength={120} onChange={(event) => setLabel(event.target.value)} />
        <AmountInput currency={draft.currency} aria-label="Item amount" className="num" value={amount} onValue={setAmount} />
      </div>
      <div className="split-pick">
        {draft.people.map((person) => (
          <button
            key={person.key}
            type="button"
            role="menuitemcheckbox"
            aria-checked={holders.includes(person.key)}
            className="split-pick-face press"
            onClick={() => dispatch({ type: 'toggleItemPerson', bill: bill.transactionId, index, person: person.key })}
          >
            <Face people={draft.people} person={person} size={40} />
            <span>{person.name}</span>
          </button>
        ))}
      </div>
      <div className="split-pop-actions">
        <button type="button" className="btn btn-sand press" onClick={() => (dispatch({ type: 'removeItem', bill: bill.transactionId, index }), onClose())}>
          Remove
        </button>
        <button type="button" className="btn btn-ink press" onClick={close}>
          Done
        </button>
      </div>
    </Floating>
  );
}

/** A typed amount as written, handed on in minor units; text that doesn't read as money is zero. */
function PersonAmount({ label, minor, currency, onChange }: { label: string; minor: number; currency: string; onChange: (minor: number) => void }) {
  const [text, setText] = useState(minor ? amountDraft(minor, currency) : '');
  return (
    <AmountInput
      currency={currency}
      className="num split-amount"
      aria-label={label}
      value={text}
      onValue={(typed) => {
        setText(typed);
        onChange(parseAmountDraft(typed) ?? 0);
      }}
    />
  );
}

function NewItem({ currency, onAdd }: { currency: string; onAdd: (label: string, amountMinor: number) => void }) {
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  return (
    <form
      className="split-new-item"
      onSubmit={(event) => {
        event.preventDefault();
        const amountMinor = parseAmountDraft(amount);
        if (label.trim() && amountMinor) onAdd(label, amountMinor);
        setLabel('');
        setAmount('');
      }}
    >
      <input aria-label="New item" placeholder="Add an item" value={label} maxLength={120} onChange={(event) => setLabel(event.target.value)} />
      <AmountInput currency={currency} aria-label="New item amount" className="num" value={amount} onValue={setAmount} />
      <button type="submit" className="icon-round icon-round-ink press" aria-label="Add the item" disabled={!label.trim() || !amount.trim()}>
        <Glyph name="plus" size={18} />
      </button>
    </form>
  );
}

/** Each person's part, live: the web shows it beside the items instead of only in the pinned bar. */
function Owes({ people, plan, money }: { people: readonly SplitPerson[]; plan: SplitPreview | null; money: (minor: number) => string }) {
  const owing = people.filter((person) => person.key !== ME && (plan?.totals[person.key] ?? 0) > 0);
  if (!plan || !owing.length) return null;
  return (
    <div className="split-rows split-owes">
      {owing.map((person) => (
        <div key={person.key} className="split-row">
          <Face people={people} person={person} size={34} />
          <span className="split-row-text">
            <b>{person.name}</b>
          </span>
          <span className="split-row-amount">
            <b className="num">{money(plan.totals[person.key]!)}</b>
            <span className="meta">owes you</span>
          </span>
        </div>
      ))}
    </div>
  );
}
