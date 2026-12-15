'use client';

import { formatMoney, monthName, ringHit, ringSegments, spentCentre, type RingOptions, type SpendSlice } from '@repo/core';
import type { PointerEvent } from 'react';
import { CategoryGlyph } from '@/components/ledger/glyph';
import { useHeldPick } from '@/lib/held-pick';

const SIZE = 200;
/** The phone's ring (284 wide) scaled to 200, so both draw the same arcs and gaps. */
const RING = { radius: 87, strokeWidth: 24, gap: 7, minSweep: 2, maxSegments: 8 } as const satisfies RingOptions;
/** The phone's 20 glyph on its 284 ring, at 200. */
const GLYPH = 14;
/** The phone's 8 of reach past an arc's edge, at 200. */
const SLOP = 6;

function point(angle: number): [number, number] {
  const rad = (angle * Math.PI) / 180;
  return [SIZE / 2 + RING.radius * Math.sin(rad), SIZE / 2 - RING.radius * Math.cos(rad)];
}

/**
 * W2-Budget's ring, laid out as the phone's: the month's spending by category, biggest first, as
 * round-capped arcs a fixed gap apart, the smallest folded into one Other arc past eight, and each
 * arc's glyph on it. A pointer on an arc reads it in the middle and fades the rest; a click holds it and
 * opens its category, until a click on it again, the middle, elsewhere or Escape (`useHeldPick`, G3).
 */
export function SpendRing({
  slices,
  spentMinor,
  budgetMinor,
  currency,
  month,
  onPick,
}: {
  slices: readonly SpendSlice[];
  spentMinor: number;
  budgetMinor: number | null;
  currency: string;
  month: string;
  onPick: (categoryId: string) => void;
}) {
  const arcs = ringSegments(
    slices.map((slice) => Number(slice.spentMinor)),
    RING,
  ).map((segment) => {
    const slice = segment.indexes.length === 1 ? slices[segment.indexes[0]!]! : null;
    return {
      ...segment,
      key: slice ? (slice.categoryId ?? 'none') : 'other',
      color: slice?.color ?? null,
      icon: slice ? (slice.categoryId ? slice.icon : 'help-circle-outline') : 'dots-horizontal',
      categoryId: slice?.categoryId ?? null,
      name: slice?.name ?? 'Other',
    };
  });
  const { picked, chartProps } = useHeldPick({
    scope: month,
    at: (event: PointerEvent<Element>) => {
      const box = event.currentTarget.getBoundingClientRect();
      const scale = SIZE / box.width;
      const hit = ringHit(arcs, (event.clientX - box.left) * scale - SIZE / 2, (event.clientY - box.top) * scale - SIZE / 2, {
        radius: RING.radius,
        strokeWidth: RING.strokeWidth,
        slop: SLOP,
      });
      return hit?.kind === 'segment' ? arcs[hit.index]!.key : null;
    },
    onHold: (key) => {
      const categoryId = arcs.find((arc) => arc.key === key)?.categoryId;
      if (categoryId) onPick(categoryId);
    },
  });
  const shown = arcs.find((arc) => arc.key === picked);
  const centre = spentCentre(spentMinor, budgetMinor, currency);
  const [whole, cents] = (shown ? formatMoney(shown.value, currency) : centre.total).split('.');
  const symbolEnd = whole!.search(/\d/);
  const label = `Spent in ${monthName(month)}, ${centre.total}${centre.line === 'spent' ? '' : `${centre.over ? ',' : ''} ${centre.line}`}, by category. Pick a slice to open its category.`;
  return (
    <div className="spend-ring" role="img" aria-label={label} data-block="spend-ring" {...chartProps}>
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
        {arcs.length === 0 && (
          <circle cx={SIZE / 2} cy={SIZE / 2} r={RING.radius} fill="none" stroke="var(--color-sand)" strokeWidth={RING.strokeWidth} />
        )}
        {arcs.map((arc) => {
          const [x1, y1] = point(arc.start);
          const [x2, y2] = point(arc.start + arc.sweep);
          return (
            <path
              key={arc.key}
              d={`M${x1.toFixed(2)},${y1.toFixed(2)} A${RING.radius},${RING.radius} 0 ${arc.sweep > 180 ? 1 : 0} 1 ${x2.toFixed(2)},${y2.toFixed(2)}`}
              fill="none"
              stroke={arc.color ?? undefined}
              strokeWidth={RING.strokeWidth}
              strokeLinecap="round"
              className="ring-slice"
              data-plain={arc.color ? undefined : true}
              data-faded={shown && shown.key !== arc.key ? '' : undefined}
            />
          );
        })}
      </svg>
      {arcs.map((arc) => {
        const [x, y] = point(arc.start + arc.sweep / 2);
        return (
          <span
            key={arc.key}
            className="ring-glyph"
            data-faded={shown && shown.key !== arc.key ? '' : undefined}
            style={{ left: x - GLYPH / 2, top: y - GLYPH / 2 }}
          >
            <CategoryGlyph name={arc.icon} onColour={Boolean(arc.color)} size={GLYPH} />
          </span>
        );
      })}
      <div className="ring-centre">
        <span className="num ring-total">
          <small>{whole!.slice(0, symbolEnd)}</small>
          {whole!.slice(symbolEnd)}
          {cents && <small>.{cents}</small>}
        </span>
        {shown ? (
          <span className="ring-of ring-name">{shown.name}</span>
        ) : (
          <span className="num ring-of" data-over={centre.over || undefined}>
            {centre.line}
          </span>
        )}
      </div>
    </div>
  );
}
