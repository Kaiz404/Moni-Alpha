'use client';

import {
  formatMoney,
  percentShares,
  shortDate,
  weekdayShort,
  type CategoryBreakdown,
  type DayKey,
  type MerchantSpend,
} from '@repo/core';
import { legacyColor, type MinorAmount } from '@repo/types';
import { useLayoutEffect, useRef, useState } from 'react';
import { Bubble } from '@/components/ledger/glyph';
import type { WalletLook } from './use-budget';
import './category-breakdown.css';

const LANDSCAPE = 'sidebar rail rail-one-column';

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
