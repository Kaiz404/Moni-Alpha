'use client';

import { dateLabel, formatMoney, merchantName, splitForTransaction, transactionRow, type FinanceDebt } from '@repo/core';
import { ME } from '@repo/types';
import Link from 'next/link';
import { Bubble, Glyph } from '@/components/ledger/glyph';
import type { Ledger } from '@/lib/ledger/use-ledger';
import { personByDebt } from '@/lib/split';
import './split.css';

/** R2: a debt a split made shows the bills it came from, each with this person's part, linking to the bill on Activity. */
export function SplitBills({ ledger, debt }: { ledger: Ledger; debt: FinanceDebt }) {
  const { projection, calendar, now, aliases, walletNames } = ledger;
  const split = debt.splitId ? projection.splitsById[debt.splitId] : undefined;
  const first = split?.definition.sources[0];
  if (!split || !first) return null;
  const of = splitForTransaction(projection, first.transactionId);
  const plan = of?.plan ?? null;
  const owing = split.definition.people.filter((person) => person.key !== ME && (plan?.totals[person.key] ?? 0) > 0);
  const key = personByDebt(owing, of?.debts ?? []).get(debt.id);
  const today = calendar.dayKey(now);
  return (
    <div className="pane-owes split-bills">
      {split.definition.sources.map((source) => {
        const bill = projection.transactionsById[source.transactionId];
        if (!bill) return null;
        const row = transactionRow({ ...bill, merchant: merchantName(bill.merchant, aliases) }, { categoriesById: projection.categoriesById, walletNames });
        const part = key ? plan?.perSource.find((each) => each.transactionId === bill.id)?.shares[key] : undefined;
        return (
          <Link key={bill.id} href={`/activity/${bill.id}`} className="pane-owes-row press">
            <Bubble icon={row.icon} color={row.color} size={36} glyph={17} />
            <span className="split-row-text">
              <b>{row.title}</b>
              <span>Split on {dateLabel(calendar.dayKey(bill.transactionDate), today)}</span>
            </span>
            {part !== undefined && <b className="num">{formatMoney(part, bill.currency)}</b>}
            <Glyph name="chevron-right" size={18} />
          </Link>
        );
      })}
    </div>
  );
}
