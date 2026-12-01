'use client';

import {
  formatMoney,
  monthShort,
  type CategoryBreakdown,
  type CategoryPerDay,
  type SpendPerDay,
} from '@repo/core';
import type { MinorAmount } from '@repo/types';
import { useState, type PointerEvent } from 'react';
import { Callout } from '@/components/ledger/chart-parts';
import './category-breakdown.css';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const LANDSCAPE = 'sidebar rail rail-one-column';
const CHART_W = 340;
const PLOT_H = 96;
const BAR_W = 28;

function months(window: SpendPerDay): string {
  const first = window.months[0]!;
  const last = window.months.at(-1)!;
  return first === last ? `in ${monthShort(first)}` : `${monthShort(first)} to ${monthShort(last)}`;
}

/** The category's average spend a day; in landscape also the months before, its spending days and its average payment. */
export function PerDayStats({
  perDay,
  breakdown,
  isCurrent,
  currency,
}: {
  perDay: CategoryPerDay;
  breakdown: CategoryBreakdown;
  isCurrent: boolean;
  currency: string;
}) {
  const { month, before } = perDay;
  return (
    <div className="detail-rule">
      <span className="caps">Average spend</span>
      <dl className="per-day">
        <div>
          <dt>{isCurrent ? 'a day this month' : `a day ${months(month)}`}</dt>
          <dd className="num">{formatMoney(month.perDayMinor, currency)}</dd>
        </div>
        {before && (
          <div data-only={LANDSCAPE}>
            <dt>{before.months.length === 1 ? `a day ${months(before)}` : `a day, ${months(before)}`}</dt>
            <dd className="num">{formatMoney(before.perDayMinor, currency)}</dd>
          </div>
        )}
        <div data-only={LANDSCAPE}>
          <dt>{breakdown.daysWithSpending === 1 ? 'day with spending' : 'days with spending'}</dt>
          <dd className="num">
            {breakdown.daysWithSpending} of {month.days}
          </dd>
        </div>
        {breakdown.perPaymentMinor !== null && (
          <div data-only={LANDSCAPE}>
            <dt>a payment</dt>
            <dd className="num">{formatMoney(breakdown.perPaymentMinor, currency)}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

/** Spending on each weekday of the month; the biggest day is the dark bar, and an amount shows under the pointer. */
function WeekdayChart({ weekdays, currency }: { weekdays: readonly MinorAmount[]; currency: string }) {
  const top = Math.max(...weekdays);
  const slot = CHART_W / WEEKDAYS.length;
  const [tip, setTip] = useState<number | null>(null);
  const point = (event: PointerEvent<HTMLDivElement>) => {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    setTip(Math.max(0, Math.min(WEEKDAYS.length - 1, Math.floor(x / slot))));
  };
  return (
    <div className="history">
      <div
        className="history-plot"
        role="img"
        aria-label={`Spending by weekday: ${WEEKDAYS.map((day, index) => `${day} ${formatMoney(weekdays[index]!, currency)}`).join(', ')}`}
        style={{ width: CHART_W, height: PLOT_H }}
        onPointerMove={point}
        onPointerLeave={() => setTip(null)}
      >
        <svg width={CHART_W} height={PLOT_H} viewBox={`0 0 ${CHART_W} ${PLOT_H}`} aria-hidden="true">
          <line x1={0} y1={PLOT_H} x2={CHART_W} y2={PLOT_H} stroke="var(--color-hairline)" strokeWidth={1.5} />
          {weekdays.map((value, index) => {
            const height = top ? Math.max(value > 0 ? 6 : 4, (PLOT_H * value) / top) : 4;
            return (
              <rect
                key={WEEKDAYS[index]}
                className="history-bar"
                x={slot * index + (slot - BAR_W) / 2}
                y={PLOT_H - height}
                width={BAR_W}
                height={height}
                rx={value > 0 ? 8 : 2}
                fill={value === top && top > 0 ? 'var(--color-ink-2)' : value > 0 ? 'var(--color-hairline)' : 'var(--color-sand)'}
              />
            );
          })}
        </svg>
        {tip !== null && <Callout x={slot * tip + slot / 2} width={CHART_W} date={WEEKDAYS[tip]!} value={formatMoney(weekdays[tip]!, currency)} />}
      </div>
      <div className="history-ticks" style={{ width: CHART_W }}>
        {WEEKDAYS.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
    </div>
  );
}

function Shares({ title, rows, total, currency }: { title: string; rows: { key: string; name: string; spentMinor: number }[]; total: number; currency: string }) {
  return (
    <div className="shares">
      <span className="caps">{title}</span>
      <ul>
        {rows.map((row) => (
          <li key={row.key}>
            <span className="share-name">{row.name}</span>
            <span className="num share-amount">{formatMoney(row.spentMinor, currency)}</span>
            <span className="meter" aria-hidden="true">
              <span style={{ width: `${total ? Math.round((row.spentMinor / total) * 100) : 0}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The desktop's extra split of a category's month: by weekday, by merchant and by wallet (#154). */
export function BreakdownSections({
  breakdown,
  walletNames,
  currency,
}: {
  breakdown: CategoryBreakdown;
  walletNames: Record<string, string>;
  currency: string;
}) {
  if (!breakdown.payments) return null;
  const total = breakdown.wallets.reduce((sum, wallet) => sum + wallet.spentMinor, 0);
  const merchants = breakdown.merchants.map((merchant) => ({ key: `m:${merchant.key}`, name: merchant.key, spentMinor: merchant.spentMinor }));
  if (breakdown.otherMinor > 0) merchants.push({ key: 'other', name: merchants.length ? 'Other' : 'No merchant', spentMinor: breakdown.otherMinor });
  const wallets = breakdown.wallets.map((wallet) => ({ key: wallet.key, name: walletNames[wallet.key] ?? 'Wallet', spentMinor: wallet.spentMinor }));
  return (
    <div data-only={LANDSCAPE}>
      <div className="detail-rule">
        <span className="caps">By weekday</span>
        <WeekdayChart weekdays={breakdown.weekdays} currency={currency} />
      </div>
      <div className="detail-rule share-cols">
        <Shares title="By merchant" rows={merchants} total={total} currency={currency} />
        <Shares title="By wallet" rows={wallets} total={total} currency={currency} />
      </div>
    </div>
  );
}
