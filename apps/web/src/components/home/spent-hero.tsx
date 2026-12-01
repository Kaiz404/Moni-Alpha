'use client';

import { amountsBetween, foldSlices, formatMoney, periodDays, totalOf, type CategoryLedger, type FinanceCategory, type HeroPeriod } from '@repo/core';
import { Bubble } from '@/components/ledger/glyph';
import { RING_COUNT, RING_STROKE, amountParts, categoryLook, ringArc } from '@/lib/home-charts';

const BOX = 148;

const SPENT_WHEN: Record<HeroPeriod, string> = {
  today: 'today',
  '7d': 'in the last 7 days',
  month: 'this month',
  '90d': 'in the last 90 days',
  '1y': 'in the last year',
  all: 'in all',
};

/**
 * The rings hero (#171, SX7-20): a ring a category for the period, the top three and Other, biggest
 * outermost, each arc its share; beside them Spent, the amount and the legend, high to low.
 */
export function SpentHero({
  spend,
  period,
  categoriesById,
  currency,
}: {
  spend: CategoryLedger;
  period: HeroPeriod;
  categoriesById: Readonly<Record<string, FinanceCategory>>;
  currency: string;
}) {
  const { start, end } = periodDays(spend, period);
  const amounts = amountsBetween(spend, start, end);
  const total = totalOf(amounts);
  const parts = foldSlices(amounts, RING_COUNT).map((slice) => ({ slice, look: categoryLook(slice, categoriesById) }));
  const money = (minor: number) => formatMoney(minor, currency);
  const big = total < 100_000 ? 46 : 38;
  const amount = amountParts(total, currency);
  const label = total
    ? `${money(total)} spent ${SPENT_WHEN[period]}: ${parts.map(({ slice, look }) => `${look.name} ${money(slice.amountMinor)}`).join(', ')}`
    : `Nothing spent ${SPENT_WHEN[period]}`;

  return (
    <div className="spent-hero" role="img" aria-label={label} data-spent-total={total}>
      <svg key={period} className="hero-rings" width={BOX} height={BOX} aria-hidden="true">
        {Array.from({ length: RING_COUNT }, (_, index) => (
          <circle key={index} cx={BOX / 2} cy={BOX / 2} r={ringArc(BOX, index, 0).radius} strokeWidth={RING_STROKE} className="ring-track" />
        ))}
        {parts.map(({ slice, look }, index) => (
          <path
            key={index}
            d={ringArc(BOX, index, slice.amountMinor / total).d}
            pathLength={100}
            strokeWidth={RING_STROKE}
            className="ring-arc"
            style={{ stroke: look.fill, animationDelay: `${200 + index * 120}ms` }}
          />
        ))}
      </svg>
      <div className="hero-side">
        <span className="hero-label">Spent</span>
        <span className="hero-amount num" style={{ fontSize: big, lineHeight: `${Math.round(big * 0.92)}px` }}>
          <small style={{ fontSize: Math.round(big * 0.36), marginTop: Math.round(big * 0.1), marginRight: Math.round(big * 0.05) }}>{amount.unit}</small>
          {amount.whole}
          {amount.cents && <small style={{ fontSize: Math.round(big * 0.36), marginTop: Math.round(big * 0.1) }}>{amount.cents}</small>}
        </span>
        {total ? (
          <ul className="hero-legend">
            {parts.map(({ slice, look }, index) => (
              <li key={index} className="hero-legend-row" style={{ animationDelay: `${400 + index * 60}ms` }}>
                <Bubble icon={look.icon} color={look.color} size={22} glyph={12} />
                <span className="hero-legend-name">{look.name}</span>
                <span className="hero-legend-amount num">{money(slice.amountMinor)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="hero-empty">Nothing spent yet</p>
        )}
      </div>
    </div>
  );
}
