import { rowBill, type TransactionRow } from '@repo/core';
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { Block } from '@/components/states/skeleton';
import { rowAmount } from '@/lib/ledger/format';
import { Bubble } from './glyph';

/** The phone's transaction row (tokens.md Lists and rows): bubble, title, meta, amount; no chevron. */
export function TxnRow({
  row,
  meta,
  href,
  style,
  lead,
}: {
  row: TransactionRow;
  meta: ReactNode;
  href: string;
  style?: CSSProperties;
  lead?: ReactNode;
}) {
  const amount = rowAmount(row);
  const bill = rowBill(row);
  return (
    <Link href={href} className="txn-row rise" style={style} data-row={row.id} data-block="txn-row">
      {lead}
      <Bubble icon={row.icon} color={row.color} />
      <span className="row-text">
        <span className="row-title">{row.title}</span>
        <span className="row-meta">
          {row.autoAdded && <span className="auto-pill">Auto</span>}
          <span className="row-meta-text">{meta}</span>
        </span>
      </span>
      <span className="num txn-amount" data-tone={amount.tone}>
        {amount.text}
        {bill && <span className="meta amount-bill">{bill}</span>}
      </span>
    </Link>
  );
}

/** The same row before its data: the frame and its slots, a block where the bubble, title, meta and amount land. */
export function TxnRowBlank({ width }: { width: number }) {
  return (
    <div className="txn-row txn-row-blank" data-block="txn-row" aria-hidden="true">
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
    </div>
  );
}
