'use client';

import { amountsBetween, foldSlices, formatMoney, periodDays, periodSaid, totalOf, type CategoryLedger, type FinanceCategory, type SpendPeriod } from '@repo/core';
import type { CSSProperties } from 'react';
import { Icon } from '@/components/icon';
import { Bubble } from '@/components/ledger/glyph';
import { Block } from '@/components/states/skeleton';
import { RING_COUNT, RING_STROKE, amountParts, categoryLook, ringArc } from '@/lib/home-charts';

const BOX = 148;

/**
 * The rings hero (#171, SX7-20): a ring a category for the period, the top three and Other, biggest
 * outermost, each arc its share; beside them Spent, the amount and the legend, high to low. With `onOther`,
 * the legend's Other is a button.
 */
/** The phone's digit sizes by how long the whole part runs, so a huge total stays on one line (#234). */
function heroSize(totalMinor: number, whole: string): number {
  if (whole.length > 11) return 22;
  if (whole.length > 9) return 26;
  if (whole.length > 7) return 30;
  return totalMinor < 100_000 ? 46 : 38;
}

export function SpentHero({
  spend,
  period,
  categoriesById,
  currency,
  onOther,
}: {
  spend: CategoryLedger;
  period: SpendPeriod;
  categoriesById: Readonly<Record<string, FinanceCategory>>;
  currency: string;
  onOther?: () => void;
}) {
  const { start, end } = periodDays(spend, period);
  const amounts = amountsBetween(spend, start, end);
  const total = totalOf(amounts);
  const parts = foldSlices(amounts, RING_COUNT).map((slice) => ({ slice, look: categoryLook(slice, categoriesById) }));
  const money = (minor: number) => formatMoney(minor, currency);
  const amount = amountParts(total, currency);
  const big = heroSize(total, amount.whole);
  const label = total
    ? `${money(total)} spent ${periodSaid(period)}: ${parts.map(({ slice, look }) => `${look.name} ${money(slice.amountMinor)}`).join(', ')}`
    : `Nothing spent ${periodSaid(period)}`;

  return (
    // The group's label says the amount and the legend, so a screen reader hears them once.
    <div className="spent-hero" role="group" aria-label={label} data-spent-total={total}>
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
        <span className="hero-label" aria-hidden="true">Spent</span>
        <span className="hero-amount num" aria-hidden="true" style={{ fontSize: big, lineHeight: `${Math.round(big * 0.92)}px` }}>
          <small style={{ fontSize: Math.round(big * 0.36), marginTop: Math.round(big * 0.1), marginRight: Math.round(big * 0.05) }}>{amount.unit}</small>
          {amount.whole}
          {amount.cents && <small style={{ fontSize: Math.round(big * 0.36), marginTop: Math.round(big * 0.1) }}>{amount.cents}</small>}
        </span>
        {total ? (
          <ul className="hero-legend">
            {parts.map(({ slice, look }, index) => {
              const cells = (
                <>
                  <Bubble icon={look.icon} color={look.color} size={22} glyph={12} />
                  <span className="hero-legend-name">{look.name}</span>
                  {slice.kind === 'other' && onOther && <Icon name="chevron-right" size={16} />}
                  <span className="hero-legend-amount num" style={{ '--chars': money(slice.amountMinor).length } as CSSProperties}>
                    {money(slice.amountMinor)}
                  </span>
                </>
              );
              const delay = { animationDelay: `${400 + index * 60}ms` };
              return slice.kind === 'other' && onOther ? (
                <li key={index}>
                  <button
                    type="button"
                    className="hero-legend-row hero-other press"
                    style={delay}
                    aria-label={`Other, ${money(slice.amountMinor)}, see every category`}
                    onClick={onOther}
                  >
                    {cells}
                  </button>
                </li>
              ) : (
                <li key={index} className="hero-legend-row" style={delay} aria-hidden="true">
                  {cells}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="hero-empty" aria-hidden="true">Nothing spent yet</p>
        )}
      </div>
    </div>
  );
}

/**
 * The rings hero before the first pull: the Spent label at once, blocks where the rings, figure and
 * legend land. `rows` is how many legend rows the hero usually shows: one for today, four over any longer period.
 */
export function SpentHeroBlocks({ rows }: { rows: 1 | 4 }) {
  return (
    <div className="spent-hero" aria-busy="true" aria-label="Spent">
      <Block h={BOX} shape="circle" tone="field" />
      <div className="hero-side">
        <span className="hero-label" aria-hidden="true">Spent</span>
        <span className="hero-amount hero-amount-sk">
          <Block w={132} h={36} tone="field" />
        </span>
        <span className="hero-legend">
          {[72, 60, 84, 48].slice(0, rows).map((width, index) => (
            <span key={index} className="hero-legend-sk">
              <Block h={22} shape="circle" tone="field" />
              <Block w={width} h={12} tone="field" />
              <Block w={64} h={14} tone="field" style={{ marginLeft: 'auto' }} />
            </span>
          ))}
        </span>
      </div>
    </div>
  );
}
