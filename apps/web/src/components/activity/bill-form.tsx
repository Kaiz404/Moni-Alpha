'use client';

import { amountDraft, billDueFrom, formChanged, billSeriesKey, currencySymbol, merchantName, parseTypedAmount, planAddBill, seriesKey, type FinanceTransaction, type NewBill, type RecurringOverrideRow } from '@repo/core';
import { billNameSchema } from '@repo/types';
import { useEffect, useState } from 'react';
import { AmountInput } from '@/components/controls/amount-input';
import { DateField } from '@/components/controls/date-picker';
import { Icon } from '@/components/icon';
import { commit, planContext } from '@/lib/ledger/commit';
import type { Ledger } from '@/lib/ledger/use-ledger';
import { moniStore } from '@/lib/moni-store';
import '@/components/ledger/table-pane.css';

const OFTEN = [
  { value: 'monthly', label: 'Every month' },
  { value: 'once', label: 'Just once' },
] as const;

/**
 * Make it a bill (#153, the phone's #136): New bill in the side panel, filled from the payment with its merchant,
 * amount and currency, due on its day of the month next time. It saves under the payment's own series with its
 * wallet and category, through the same plan the phone writes with.
 */
export function BillForm({
  ledger,
  transaction,
  onClose,
  onSaved,
  onChanged,
}: {
  ledger: Ledger;
  transaction: FinanceTransaction;
  /** Leaving without saving: the screen asks first while `onChanged` last said true. */
  onClose: () => void;
  onSaved: () => void;
  onChanged: (changed: boolean) => void;
}) {
  const { calendar, now, aliases, userId } = ledger;
  const today = calendar.dayKey(now);
  const currency = transaction.currency;
  const [opened] = useState(() => ({
    name: merchantName(transaction.merchant, aliases) ?? transaction.merchant ?? '',
    amount: amountDraft(transaction.amountMinor, currency),
    often: 'monthly' as 'monthly' | 'once',
    due: billDueFrom(calendar.dayKey(transaction.transactionDate), today),
  }));
  const [name, setName] = useState(opened.name);
  const [amount, setAmount] = useState(opened.amount);
  const [often, setOften] = useState(opened.often);
  const [due, setDue] = useState(opened.due);
  const changed = formChanged(opened, { name, amount, often, due });
  useEffect(() => onChanged(changed), [changed, onChanged]);
  useEffect(() => () => onChanged(false), [onChanged]);

  const amountMinor = parseTypedAmount(amount, currency);
  const named = billSeriesKey(name, currency) !== null;
  const fits = billNameSchema.safeParse(name).success;
  const ready = Boolean(amountMinor) && named && fits;
  const label = !amountMinor ? 'Add an amount' : !named ? 'Name the bill' : !fits ? 'Shorten the name' : 'Add bill';

  const save = () => {
    const key = seriesKey(transaction);
    if (!ready || !amountMinor || !key) return;
    const bill: NewBill = {
      name,
      amountMinor,
      currency,
      dueDate: due,
      once: often === 'once',
      from: { seriesKey: key, walletId: transaction.walletId, categoryId: transaction.categoryId },
    };
    const rows = Object.values((moniStore().recurringOverrides$.peek() ?? {}) as Record<string, RecurringOverrideRow | undefined>).filter(
      (row): row is RecurringOverrideRow => Boolean(row),
    );
    if (commit(planAddBill(rows, bill, planContext(userId)), `${name.trim()} added to bills`)) onSaved();
  };
  const keys = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
      event.preventDefault();
      event.stopPropagation();
      save();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }
  };

  return (
    <div className="detail-body bill-form" role="form" aria-label="New bill" onKeyDown={keys}>
      <div className="pane-top" data-only="phone">
        <button type="button" className="icon-round icon-round-line press" aria-label="Back" onClick={onClose}>
          <Icon name="chevron-left" size={22} />
        </button>
        <span className="pane-top-title">New bill</span>
      </div>
      <h2 className="detail-name" data-only="sidebar rail rail-one-column">
        New bill
      </h2>
      <label className="bill-input">
        <span className="label-text">Name</span>
        <input value={name} placeholder="e.g. Unifi fibre" autoFocus onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="bill-input bill-amount">
        <span className="label-text">Amount</span>
        <b>{currencySymbol(currency)}</b>
        <AmountInput currency={currency} className="num" value={amount} aria-label={`Amount in ${currency}`} onValue={setAmount} />
      </label>
      <div className="seg-tabs bill-often" role="radiogroup" aria-label="How often">
        {OFTEN.map((option) => (
          <button key={option.value} type="button" role="radio" aria-checked={often === option.value} onClick={() => setOften(option.value)}>
            {option.label}
          </button>
        ))}
      </div>
      <div className="field-row">
        <span className="label-text">Due</span>
        <DateField label="Due" className="pill-field press" min={today} today={today} value={due} onChange={setDue} />
      </div>
      <span style={{ flex: '1 1 auto' }} />
      <button type="button" className="btn btn-ink btn-lg press bill-save" disabled={!ready} onClick={save}>
        {label}
        <span className="kbd kbd-on-ink">Enter</span>
      </button>
    </div>
  );
}
