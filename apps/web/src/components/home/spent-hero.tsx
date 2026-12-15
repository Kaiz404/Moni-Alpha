'use client';

import {
  HERO_RINGS_MOST,
  amountsBetween,
  formatMoney,
  heroRingAt,
  heroRingTracks,
  heroRings,
  periodDays,
  periodSaid,
  totalOf,
  type CategoryLedger,
  type FinanceCategory,
  type SpendPeriod,
} from '@repo/core';
import { useState, type CSSProperties, type PointerEvent } from 'react';
import { Icon } from '@/components/icon';
import { Bubble } from '@/components/ledger/glyph';
import { Block } from '@/components/states/skeleton';
import { amountParts, categoryLook } from '@/lib/home-charts';

const BOX = 148;
/** The ranked list beside the rings stops here; the rest are on the rings and behind the side's click. */
const LIST_ROWS = 3;

/** The phone's digit sizes by how long the whole part runs, so a huge total stays on one line (#234). */
function heroSize(totalMinor: number, whole: string): number {
  if (whole.length > 11) return 22;
  if (whole.length > 9) return 26;
  if (whole.length > 7) return 30;
  return totalMinor < 100_000 ? 46 : 38;
}

/**
 * The rings hero (#266, SX7-20): a ring for each category spent on in the period, up to six and thinner as
 * there are more, biggest outermost, each arc its share; from seven, the top five and Other. A pointer on a
 * ring shows its category and amount where Spent sits and fades the rest (G2, G3). Beside the rings, Spent,
 * the amount and the top three; with `onOpen`, that whole side is a button that opens every category.
 */
export function SpentHero({
  spend,
  period,
  categoriesById,
  currency,
  onOpen,
}: {
  spend: CategoryLedger;
  period: SpendPeriod;
  categoriesById: Readonly<Record<string, FinanceCategory>>;
  currency: string;
  onOpen?: () => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const { start, end } = periodDays(spend, period);
  const amounts = amountsBetween(spend, start, end);
  const total = totalOf(amounts);
  const rings = heroRings(amounts, BOX);
  const parts = rings.slices.map((slice) => ({ slice, look: categoryLook(slice, categoriesById) }));
  const money = (minor: number) => formatMoney(minor, currency);
  const shown = picked === null ? undefined : parts[picked];
  const shownMinor = shown ? shown.slice.amountMinor : total;
  const amount = amountParts(shownMinor, currency);
  const big = heroSize(shownMinor, amount.whole);
  const label = total
    ? `${money(total)} spent ${periodSaid(period)}: ${parts.map(({ slice, look }) => `${look.name} ${money(slice.amountMinor)}`).join(', ')}`
    : `Nothing spent ${periodSaid(period)}`;

  const ringAt = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const scale = BOX / box.width;
    return heroRingAt(rings, Math.hypot((event.clientX - box.left) * scale - BOX / 2, (event.clientY - box.top) * scale - BOX / 2));
  };
  const lift = () => setPicked(null);
  const innermost = rings.radii[rings.radii.length - 1]!;
  const rows = parts.slice(0, LIST_ROWS).map(({ slice, look }, index) => (
    <span key={index} className="hero-legend-row" data-block="hero-legend-row" style={{ animationDelay: `${400 + index * 60}ms` }}>
      <Bubble icon={look.icon} color={look.color} size={22} glyph={12} />
      <span className="hero-legend-name">{look.name}</span>
      <span className="hero-legend-amount num" style={{ '--chars': money(slice.amountMinor).length } as CSSProperties}>
        {money(slice.amountMinor)}
      </span>
    </span>
  ));

  const side = (
    <>
      <span className="hero-label" aria-hidden="true">
        {shown ? shown.look.name : 'Spent'}
        {total > 0 && onOpen && <Icon name="chevron-right" size={16} />}
      </span>
      <span className="hero-amount num" aria-hidden="true" style={{ fontSize: big, lineHeight: `${Math.round(big * 0.92)}px` }}>
        <small style={{ fontSize: Math.round(big * 0.36), marginTop: Math.round(big * 0.1), marginRight: Math.round(big * 0.05) }}>{amount.unit}</small>
        {amount.whole}
        {amount.cents && <small style={{ fontSize: Math.round(big * 0.36), marginTop: Math.round(big * 0.1) }}>{amount.cents}</small>}
      </span>
      {total ? (
        <span className="hero-legend" aria-hidden="true">
          {rows}
        </span>
      ) : (
        <p className="hero-empty" aria-hidden="true">Nothing spent yet</p>
      )}
    </>
  );

  return (
    // The group's label says the amount and every ring, so a screen reader hears them once.
    <div className="spent-hero" role="group" aria-label={label} data-spent-total={total} data-block="hero">
      <svg
        className="hero-rings"
        data-block="hero-rings"
        width={BOX}
        height={BOX}
        aria-hidden="true"
        onPointerDown={(event) => {
          if (event.pointerType !== 'mouse') event.currentTarget.setPointerCapture(event.pointerId);
          setPicked(ringAt(event));
        }}
        onPointerMove={(event) => setPicked(ringAt(event))}
        onPointerUp={(event) => {
          if (event.pointerType !== 'mouse') lift();
        }}
        onPointerCancel={lift}
        onPointerLeave={lift}
      >
        {Array.from({ length: HERO_RINGS_MOST }, (_, ring) => {
          const on = ring < rings.radii.length;
          const part = parts[ring];
          const geometry = { r: rings.radii[ring] ?? innermost, strokeWidth: rings.stroke } as CSSProperties;
          return (
            <g key={ring}>
              <circle cx={BOX / 2} cy={BOX / 2} className="ring-track" data-off={on ? undefined : ''} style={geometry} />
              <circle
                cx={BOX / 2}
                cy={BOX / 2}
                pathLength={100}
                transform={`rotate(-90 ${BOX / 2} ${BOX / 2})`}
                className="ring-arc"
                data-off={part ? undefined : ''}
                data-faded={picked !== null && picked !== ring ? '' : undefined}
                style={{
                  ...geometry,
                  stroke: part?.look.fill,
                  strokeDasharray: `${part ? Math.min((part.slice.amountMinor / total) * 100, 99.99) : 0} 100`,
                  animationDelay: `${200 + ring * 120}ms`,
                }}
              />
            </g>
          );
        })}
      </svg>
      {total && onOpen ? (
        <button type="button" className="hero-side hero-open press" aria-label="See every category" onClick={onOpen}>
          {side}
        </button>
      ) : (
        <div className="hero-side">{side}</div>
      )}
    </div>
  );
}

/**
 * The rings hero before the first pull: the Spent label and the rings' empty tracks at once, blocks where the
 * figure and legend rows land. `rings` is how many categories the hero usually shows: one for today, four over
 * any longer period.
 */
export function SpentHeroBlocks({ rings }: { rings: 1 | 4 }) {
  const tracks = heroRingTracks(rings, BOX);
  return (
    <div className="spent-hero" aria-busy="true" aria-label="Spent" data-block="hero">
      <svg className="hero-rings" data-block="hero-rings" width={BOX} height={BOX} aria-hidden="true">
        {tracks.radii.map((r) => (
          <circle key={r} cx={BOX / 2} cy={BOX / 2} className="ring-track" style={{ r, strokeWidth: tracks.stroke } as CSSProperties} />
        ))}
      </svg>
      <div className="hero-side">
        <span className="hero-label" aria-hidden="true">Spent</span>
        <span className="hero-amount hero-amount-sk">
          <Block w={132} h={36} tone="field" />
        </span>
        <span className="hero-legend">
          {[72, 60, 84].slice(0, Math.min(rings, LIST_ROWS)).map((width, index) => (
            <span key={index} className="hero-legend-row" data-block="hero-legend-row">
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
