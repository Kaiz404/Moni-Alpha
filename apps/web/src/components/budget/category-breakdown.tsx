'use client';

import {
  formatMoney,
  monthName,
  monthShort,
  percentShares,
  shortDate,
  weekdayShort,
  type CategoryBreakdown,
  type CategoryPerDay,
  type DayKey,
  type MerchantSpend,
  type SpendPerDay,
} from '@repo/core';
import { legacyColor, type MinorAmount } from '@repo/types';
import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { Callout } from '@/components/ledger/chart-parts';
import { Bubble } from '@/components/ledger/glyph';
import type { WalletLook } from './use-budget';
import './category-breakdown.css';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const LANDSCAPE = 'sidebar rail rail-one-column';
const PLOT_H = 96;

/** A chart's box width, followed as the pane resizes, so the bars fill a column or the phone's page. */
export function useBoxWidth<T extends HTMLElement>(initial: number) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(initial);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.round(entry!.contentRect.width);
      if (next > 0) setWidth(next);
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

function monthsSpan(window: SpendPerDay): string {
  const first = window.months[0]!;
  const last = window.months.at(-1)!;
  return first === last ? monthName(first) : `${monthShort(first)} to ${monthShort(last)}`;
}

function days(count: number): string {
  return `${count} ${count === 1 ? 'day' : 'days'}`;
}

/**
 * A day on average as two tiles (W3-BudgetCategory, #177 decision 3): the month on show, then the three
 * full months before it, so the user sees whether this month runs hotter than usual.
 */
export function PerDayTiles({ perDay, isCurrent, currency }: { perDay: CategoryPerDay; isCurrent: boolean; currency: string }) {
  const { month, before } = perDay;
  return (
    <div className="per-day-tiles">
      <div className="per-day-tile">
        <span className="per-day-label">{isCurrent ? 'This month' : monthName(month.months[0]!)}</span>
        <span className="num per-day-value">{formatMoney(month.perDayMinor, currency)} a day</span>
        <span className="per-day-meta">{isCurrent ? `${days(month.days)} so far` : days(month.days)}</span>
      </div>
      <div className="per-day-tile">
        <span className="per-day-label">{before ? `Last ${before.months.length === 1 ? 'month' : `${before.months.length} months`}` : 'Months before'}</span>
        <span className="num per-day-value">{before ? `${formatMoney(before.perDayMinor, currency)} a day` : 'Nothing yet'}</span>
        <span className="per-day-meta">{before ? `${monthsSpan(before)}, ${days(before.days)}` : 'No spending before this month'}</span>
      </div>
    </div>
  );
}

/** A day by weekday: each weekday's average this month; the biggest is the dark bar, and an amount shows under the pointer. */
export function WeekdayChart({ averages, currency }: { averages: readonly MinorAmount[]; currency: string }) {
  const [box, width] = useBoxWidth<HTMLDivElement>(250);
  const top = Math.max(...averages);
  const slot = width / WEEKDAYS.length;
  const barW = Math.min(28, Math.max(10, slot - 12));
  const [tip, setTip] = useState<number | null>(null);
  const point = (event: PointerEvent<HTMLDivElement>) => {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    setTip(Math.max(0, Math.min(WEEKDAYS.length - 1, Math.floor(x / slot))));
  };
  return (
    <div className="history" ref={box}>
      <div
        className="history-plot"
        role="img"
        aria-label={`A day by weekday: ${WEEKDAYS.map((day, index) => `${day} ${formatMoney(averages[index]!, currency)}`).join(', ')}`}
        style={{ width, height: PLOT_H }}
        onPointerMove={point}
        onPointerLeave={() => setTip(null)}
      >
        <svg width={width} height={PLOT_H} viewBox={`0 0 ${width} ${PLOT_H}`} aria-hidden="true">
          <line x1={0} y1={PLOT_H} x2={width} y2={PLOT_H} stroke="var(--color-hairline)" strokeWidth={1.5} />
          {averages.map((value, index) => {
            const height = top ? Math.max(value > 0 ? 6 : 4, (PLOT_H * value) / top) : 4;
            return (
              <rect
                key={WEEKDAYS[index]}
                className="history-bar"
                x={slot * index + (slot - barW) / 2}
                y={PLOT_H - height}
                width={barW}
                height={height}
                rx={value > 0 ? Math.min(8, barW / 2) : 2}
                fill={value === top && top > 0 ? 'var(--color-ink-2)' : value > 0 ? 'var(--color-hairline)' : 'var(--color-sand)'}
              />
            );
          })}
        </svg>
        {tip !== null && <Callout x={slot * tip + slot / 2} width={width} date={WEEKDAYS[tip]!} value={`${formatMoney(averages[tip]!, currency)} a day`} />}
      </div>
      <div className="history-ticks" style={{ width }}>
        {WEEKDAYS.map((day, index) => (
          <span key={day} data-current={(averages[index] === top && top > 0) || undefined}>
            {day.charAt(0)}
          </span>
        ))}
      </div>
    </div>
  );
}

function payments(count: number): string {
  return `${count} ${count === 1 ? 'payment' : 'payments'}`;
}

/**
 * The desktop's split of a category's month (#154, #176): By merchant with each one's payments and share,
 * and By wallet as one bar in the wallets' colours with its rows, then the month's spending days, its
 * average payment and its biggest.
 */
export function BreakdownSections({
  breakdown,
  merchants,
  biggest,
  walletLook,
  monthDays,
  currency,
}: {
  breakdown: CategoryBreakdown;
  merchants: { merchants: MerchantSpend[]; count: number };
  biggest: { amountMinor: MinorAmount; day: DayKey } | null;
  walletLook: (walletId: string) => WalletLook;
  monthDays: number;
  currency: string;
}) {
  if (!breakdown.payments) return null;
  const merchantShares = percentShares([...merchants.merchants.map((merchant) => merchant.spentMinor), breakdown.otherMinor]);
  const walletShares = percentShares(breakdown.wallets.map((wallet) => wallet.spentMinor));
  const restCount = merchants.count - merchants.merchants.length;
  const rest = restCount > 0 ? `${restCount} more ${restCount === 1 ? 'place' : 'places'}` : merchants.merchants.length ? 'Other' : 'No merchant';
  return (
    <div className="detail-rule share-cols" data-only={LANDSCAPE}>
      <div className="shares">
        <span className="caps">By merchant</span>
        <ul>
          {merchants.merchants.map((merchant, index) => {
            const wallet = walletLook(merchant.walletId);
            return (
              <li key={merchant.name}>
                <Bubble mdi icon={wallet.icon} color={wallet.color} size={28} glyph={15} label={wallet.name} />
                <span className="share-text">
                  <b className="share-name">{merchant.name}</b>
                  <span className="share-meta">{payments(merchant.payments)}</span>
                </span>
                <span className="num share-pct">{merchantShares[index]}%</span>
                <span className="num share-amount">{formatMoney(merchant.spentMinor, currency)}</span>
              </li>
            );
          })}
          {breakdown.otherMinor > 0 && (
            <li className="share-rest">
              <span className="share-text">
                <span className="share-name">{rest}</span>
              </span>
              <span className="num share-amount">{formatMoney(breakdown.otherMinor, currency)}</span>
            </li>
          )}
        </ul>
      </div>
      <div className="shares">
        <span className="caps">By wallet</span>
        <span className="wallet-split" aria-hidden="true">
          {breakdown.wallets.map((wallet) => (
            <span key={wallet.key} style={{ flexGrow: wallet.spentMinor, background: legacyColor(walletLook(wallet.key).color) ?? 'var(--color-sand)' }} />
          ))}
        </span>
        <ul>
          {breakdown.wallets.map((wallet, index) => {
            const look = walletLook(wallet.key);
            return (
              <li key={wallet.key}>
                <Bubble icon={look.icon} color={look.color} size={28} glyph={15} />
                <span className="share-text">
                  <b className="share-name">{look.name}</b>
                </span>
                <span className="num share-pct">{walletShares[index]}%</span>
                <span className="num share-amount">{formatMoney(wallet.spentMinor, currency)}</span>
              </li>
            );
          })}
        </ul>
        <dl className="share-stats">
          <div>
            <dt>Days with spending</dt>
            <dd className="num">
              {breakdown.daysWithSpending} of {monthDays}
            </dd>
          </div>
          {breakdown.perPaymentMinor !== null && (
            <div>
              <dt>Average a payment</dt>
              <dd className="num">{formatMoney(breakdown.perPaymentMinor, currency)}</dd>
            </div>
          )}
          {biggest && (
            <div>
              <dt>Biggest</dt>
              <dd className="num">
                {formatMoney(biggest.amountMinor, currency)}, {weekdayShort(biggest.day)} {shortDate(biggest.day)}
              </dd>
            </div>
          )}
        </dl>
      </div>
    </div>
  );
}
