'use client';

import {
  dayLabel,
  formatMoney,
  formatSignedMoney,
  monthName,
  monthShort,
  type CategoryBreakdown,
  type CategoryPerDay,
  type DayKey,
  type FinanceProposal,
  type MerchantSpend,
  type FinanceTransaction,
} from '@repo/core';
import { legacyColor, type MinorAmount } from '@repo/types';
import Link from 'next/link';
import { useState, type PointerEvent } from 'react';
import { chartTop, type BudgetLine } from '@/lib/budget-view';
import type { Calendar } from '@repo/core';
import { Callout } from '@/components/ledger/chart-parts';
import { Bubble, Glyph } from '@/components/ledger/glyph';
import { reviewHref } from '@/lib/review-view';
import { BudgetEditor, type BudgetEdit } from './budget-editor';
import { BreakdownSections, PerDayTiles, WeekdayChart, useBoxWidth } from './category-breakdown';
import type { WalletLook } from './use-budget';

const LANDSCAPE = 'sidebar rail rail-one-column';
const CHART_H = 150;
const AXIS = 44;
const PLOT_H = CHART_H - 4;
const PAGE = 6;

/**
 * Six months of one category against its budget line; the month on show wears the category's colour
 * (Coral once over), and a month's spending shows under the pointer.
 */
function HistoryChart({ line, months, currency }: { line: BudgetLine; months: readonly string[]; currency: string }) {
  const [box, width] = useBoxWidth<HTMLDivElement>(250);
  const top = chartTop(line.months, line.budgetMinor);
  const x0 = AXIS + 8;
  const slot = (width - x0) / months.length;
  const barW = Math.min(30, Math.max(12, slot - 8));
  const y = (minor: number) => PLOT_H - (PLOT_H * minor) / top;
  const over = line.note.tone === 'over';
  const lineY = line.budgetMinor ? Math.max(22, Math.min(PLOT_H, y(line.budgetMinor))) : null;
  const last = months.length - 1;
  const [tip, setTip] = useState<number | null>(null);
  const point = (event: PointerEvent<HTMLDivElement>) => {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    setTip(x < x0 ? null : Math.min(last, Math.floor((x - x0) / slot)));
  };
  return (
    <div className="history" ref={box}>
      <div
        className="history-plot"
        role="img"
        aria-label={`${line.name} spending by month: ${months.map((month, index) => `${monthShort(month)} ${formatMoney(line.months[index] ?? 0, currency)}`).join(', ')}`}
        style={{ width: width, height: CHART_H }}
        onPointerMove={point}
        onPointerLeave={() => setTip(null)}
      >
        <svg width={width} height={CHART_H} viewBox={`0 0 ${width} ${CHART_H}`} aria-hidden="true">
          <line x1={x0} y1={PLOT_H} x2={width} y2={PLOT_H} stroke="var(--color-hairline)" strokeWidth={1.5} />
          {months.map((month, index) => {
            const value = line.months[index] ?? 0;
            const height = Math.max(value > 0 ? 6 : 4, PLOT_H - y(value));
            return (
              <rect
                key={month}
                className="history-bar"
                x={x0 + slot * index + (slot - barW) / 2}
                y={PLOT_H - height}
                width={barW}
                height={height}
                rx={value > 0 ? 8 : 2}
                fill={index === last ? (over ? 'var(--color-coral)' : (legacyColor(line.color) ?? 'var(--color-ink-2)')) : value > 0 ? 'var(--color-hairline)' : 'var(--color-sand)'}
              />
            );
          })}
        </svg>
        <span className="num history-axis" style={{ top: -8 }}>
          {formatMoney(top, currency, { whole: true })}
        </span>
        <span className="num history-axis" style={{ top: PLOT_H - 8 }}>
          {formatMoney(0, currency, { whole: true })}
        </span>
        {lineY !== null && (
          <>
            <span className="history-budget" style={{ left: x0, top: lineY }} />
            <span className="num history-budget-label" style={{ left: x0, top: lineY - 18 }}>
              {formatMoney(line.budgetMinor!, currency, { whole: true })} budget
            </span>
          </>
        )}
        {tip !== null && <Callout x={x0 + slot * tip + slot / 2} width={width} date={monthName(months[tip]!)} value={formatMoney(line.months[tip] ?? 0, currency)} />}
      </div>
      <div className="history-ticks" style={{ width: width, paddingLeft: x0 }}>
        {months.map((month, index) => (
          <span key={month} data-current={index === last || undefined}>
            {monthShort(month)}
          </span>
        ))}
      </div>
    </div>
  );
}

export function CategoryPane({
  line,
  month,
  months,
  currency,
  isCurrent,
  payments,
  detail,
  toReview,
  walletNames,
  walletLook,
  calendar,
  today,
  edit,
  editing,
  onEdit,
  onDraft,
  onSave,
  onCancel,
  onClose,
}: {
  line: BudgetLine;
  month: string;
  months: readonly string[];
  currency: string;
  isCurrent: boolean;
  payments: readonly FinanceTransaction[];
  detail: {
    perDay: CategoryPerDay;
    breakdown: CategoryBreakdown;
    merchants: { merchants: MerchantSpend[]; count: number };
    weekdayAverages: MinorAmount[];
    biggest: { amountMinor: MinorAmount; day: DayKey } | null;
  };
  toReview: readonly FinanceProposal[];
  walletNames: Record<string, string>;
  walletLook: (walletId: string) => WalletLook;
  calendar: Calendar;
  today: string;
  edit: BudgetEdit | null;
  /** The pane shows the editor: the edit started here, or the table that started it is hidden. */
  editing: boolean;
  onEdit: () => void;
  onDraft: (draft: string) => void;
  onSave: () => void;
  onCancel: () => void;
  onClose: () => void;
}) {
  const reviewRows = isCurrent ? toReview : [];
  const meta = payments.length
    ? `${payments.length} ${payments.length === 1 ? 'payment' : 'payments'}${reviewRows.length ? `, ${reviewRows.length} to review` : ''}`
    : 'No payments yet';
  return (
    <div className="detail-body" key={line.categoryId} data-category={line.categoryId}>
      <div className="detail-top" data-only="phone">
        <Link href="/budget" className="round-btn small phone-back" aria-label="Back" onClick={(event) => { event.preventDefault(); onClose(); }}>
          <Glyph name="chevron-left" />
        </Link>
      </div>
      <div className="detail-head">
        <Bubble icon={line.icon} color={line.color} size={48} glyph={26} />
        <div className="row-text">
          <h2 className="detail-name">{line.name}</h2>
          <span>{meta}</span>
        </div>
      </div>
      <div className="pane-money">
        <div className="pane-money-row">
          <span className="num hero-amount">{formatMoney(line.spentMinor, currency)}</span>
          {line.budgetMinor !== null && (
            <span className={`num pane-left tone-${line.note.tone}`}>{line.note.label}</span>
          )}
        </div>
        {line.budgetMinor !== null && (
          <span className="meter" data-tone={line.note.tone === 'over' ? 'over' : undefined} style={{ height: 8 }}>
            <span style={{ width: `${Math.round((line.note.ratio ?? 0) * 100)}%` }} />
          </span>
        )}
        <div className="field-row">
          <span className="label-text">Monthly budget, every month</span>
          {editing && edit ? (
            <BudgetEditor name={`${line.name} budget`} draft={edit.draft} at={edit.at} onDraft={onDraft} onSave={onSave} onCancel={onCancel} wide />
          ) : line.budgetMinor !== null ? (
            <button type="button" className="pill-field num" onClick={onEdit} aria-label={`${line.name} monthly budget, ${formatMoney(line.budgetMinor, currency, { whole: true })}, edit (E)`}>
              {formatMoney(line.budgetMinor, currency, { whole: true })}
              <Glyph name="pencil-outline" size={16} />
              <span className="kbd kbd-inline desk-nav">E</span>
            </button>
          ) : (
            <button type="button" className="set-btn" onClick={onEdit}>
              <Glyph name="plus" size={16} />
              Set a budget
              <span className="kbd kbd-inline desk-nav">E</span>
            </button>
          )}
        </div>
      </div>
      <PerDayTiles perDay={detail.perDay} isCurrent={isCurrent} currency={currency} />
      <div className="pane-charts">
        <div className="detail-rule">
          <span className="caps">Last {months.length} months</span>
          <HistoryChart line={line} months={months} currency={currency} />
        </div>
        {detail.breakdown.payments > 0 && (
          <div className="detail-rule" data-only={LANDSCAPE}>
            <span className="caps">A day by weekday</span>
            <WeekdayChart averages={detail.weekdayAverages} currency={currency} />
          </div>
        )}
      </div>
      <BreakdownSections
        breakdown={detail.breakdown}
        merchants={detail.merchants}
        biggest={detail.biggest}
        walletLook={walletLook}
        monthDays={detail.perDay.month.days}
        currency={currency}
      />
      <PaneRows key={month} line={line} heading={isCurrent ? 'This month' : `In ${monthShort(month)}`} reviewRows={reviewRows} payments={payments} currency={currency} walletNames={walletNames} calendar={calendar} today={today} />
    </div>
  );
}

/** The category's captures to review, then its payments, six to a page so the pane never leaves Budget. */
function PaneRows({
  line,
  heading,
  reviewRows,
  payments,
  currency,
  walletNames,
  calendar,
  today,
}: {
  line: BudgetLine;
  heading: string;
  reviewRows: readonly FinanceProposal[];
  payments: readonly FinanceTransaction[];
  currency: string;
  walletNames: Record<string, string>;
  calendar: Calendar;
  today: string;
}) {
  const [page, setPage] = useState(1);
  const rows = [...reviewRows.map((proposal) => ({ kind: 'review' as const, proposal })), ...payments.map((payment) => ({ kind: 'payment' as const, payment }))];
  const pages = Math.ceil(rows.length / PAGE);
  const shown = rows.slice((page - 1) * PAGE, page * PAGE);
  return (
    <>
      <div className="detail-rule pane-list-head">
        <span className="caps">{heading}</span>
      </div>
      <div className="pane-list">
        {shown.map((row) =>
          row.kind === 'review' ? (
            <Link key={row.proposal.id} href={reviewHref(row.proposal.id)} className="pane-row">
              <Bubble icon={line.icon} color={line.color} size={30} glyph={16} />
              <span className="row-text">
                <b>{row.proposal.merchant ?? row.proposal.description ?? line.name}</b>
                <span className="pane-row-meta">
                  <span className="review-count">To review</span>
                  {dayLabel(calendar.dayKey(row.proposal.transactionDate ?? row.proposal.createdAt), today)}, {row.proposal.walletId ? (walletNames[row.proposal.walletId] ?? 'no wallet') : 'no wallet'}
                </span>
              </span>
              <span className="num pane-row-amount tone-plain">{formatMoney(row.proposal.amountMinor ?? 0, currency)}</span>
            </Link>
          ) : (
            <Link key={row.payment.id} href={`/activity/${row.payment.id}`} className="pane-row">
              <Bubble icon={line.icon} color={line.color} size={30} glyph={16} />
              <span className="row-text">
                <b>{row.payment.merchant ?? row.payment.description ?? line.name}</b>
                <span>
                  {dayLabel(calendar.dayKey(row.payment.transactionDate), today)}, {walletNames[row.payment.walletId] ?? 'Wallet'}
                </span>
              </span>
              <span className="num pane-row-amount">{formatSignedMoney('expense', row.payment.amountMinor, currency)}</span>
            </Link>
          ),
        )}
        {rows.length === 0 && (
          <div className="dashed-tile">
            <Glyph name="receipt-text-outline" size={22} />
            <span>
              <b>Nothing spent on {line.name} yet</b>
              <br />
              Payments you file under {line.name} show here.
            </span>
          </div>
        )}
      </div>
      {pages > 1 && (
        <div className="pane-pages">
          <span className="meta num" data-testid="pane-range">
            {(page - 1) * PAGE + 1} to {Math.min(page * PAGE, rows.length)} of {rows.length}
          </span>
          <nav aria-label="Pages" className="pager">
            <button type="button" className="pg press" aria-label="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)}>
              <Glyph name="chevron-left" size={20} />
            </button>
            {Array.from({ length: pages }, (_, index) => index + 1).map((number) => (
              <button type="button" key={number} className="pg num press" aria-current={number === page ? 'page' : undefined} onClick={() => setPage(number)}>
                {number}
              </button>
            ))}
            <button type="button" className="pg press" aria-label="Next page" disabled={page === pages} onClick={() => setPage(page + 1)}>
              <Glyph name="chevron-right" size={20} />
            </button>
          </nav>
        </div>
      )}
    </>
  );
}
