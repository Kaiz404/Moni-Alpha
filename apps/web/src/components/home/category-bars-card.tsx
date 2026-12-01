'use client';

import {
  BARS_PERIODS,
  amountsBetween,
  categoryBarChart,
  categoryBuckets,
  foldSlices,
  formatMoney,
  periodDays,
  periodHead,
  shareLabel,
  totalOf,
  type BarsPeriod,
  type CategoryBar,
  type CategoryLedger,
  type CategorySlice,
  type FinanceCategory,
} from '@repo/core';
import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from '@/components/icon';
import { useSize } from '@/components/ledger/chart-parts';
import { Bubble, Glyph } from '@/components/ledger/glyph';
import { categoryLook } from '@/lib/home-charts';
import { PeriodPicker } from './period-picker';

const LIST_MOST = 6;

/** The bar's outline: square at the base, its top corners rounded. */
function outline(bar: CategoryBar, base: number): string {
  const { x, width, top, radius } = bar;
  return `M${x},${base} V${top + radius} Q${x},${top} ${x + radius},${top} H${x + width - radius} Q${x + width},${top} ${x + width},${top + radius} V${base} Z`;
}

/**
 * Spent by category (#172, SX7-31 and SX7-40 to SX7-56): stacked bars over the card's own period, nothing
 * picked at first. A click or Enter on a bar picks it and lists its breakdown; the x, a second click or
 * Esc goes back to the whole period. The arrow keys walk the bars. A new period drops the pick.
 */
export function CategoryBarsCard({
  spend,
  categoriesById,
  currency,
}: {
  spend: CategoryLedger;
  categoriesById: Readonly<Record<string, FinanceCategory>>;
  currency: string;
}) {
  const [period, setPeriod] = useState<BarsPeriod>('7d');
  const [pick, setPick] = useState<number | null>(null);
  const [opened, setOpened] = useState(false);
  const [focus, setFocus] = useState<number | null>(null);
  const [plotRef, size] = useSize<HTMLDivElement>();
  const bars = useRef<(HTMLButtonElement | null)[]>([]);
  const wide = size.width > 420;
  const buckets = useMemo(() => categoryBuckets(spend, period), [spend, period]);
  const chart = useMemo(
    () => (size.width > 0 ? categoryBarChart({ buckets, pick, currency, width: size.width, height: wide ? 196 : 150 }) : null),
    [buckets, pick, currency, size.width, wide],
  );
  const picked = pick === null ? null : (buckets[pick] ?? null);
  const amounts = useMemo(() => {
    if (picked) return picked.amounts;
    const { start, end } = periodDays(spend, period);
    return amountsBetween(spend, start, end);
  }, [picked, spend, period]);
  const total = totalOf(amounts);
  const head = picked ? picked.head : periodHead(spend, period);
  const money = (minor: number) => formatMoney(minor, currency);

  const choose = (index: number | null) => {
    setPick((current) => (index === current ? null : index));
    setOpened(false);
  };
  const changePeriod = (next: BarsPeriod) => {
    setPeriod(next);
    setPick(null);
    setFocus(null);
    setOpened(false);
  };
  const walk = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = buckets.length - 1;
    const to =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? Math.min(index + 1, last)
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? Math.max(index - 1, 0)
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (event.key === 'Escape' && pick !== null) {
      event.preventDefault();
      event.stopPropagation();
      choose(null);
      return;
    }
    if (to === null) return;
    event.preventDefault();
    setFocus(to);
    setPick(to);
    setOpened(false);
    bars.current[to]?.focus();
  };
  const tabStop = focus ?? pick ?? buckets.findIndex((bucket) => bucket.current);

  const rows: CategorySlice[] = opened ? amounts.map((amount) => ({ kind: 'category', ...amount })) : foldSlices(amounts, LIST_MOST);

  return (
    <section aria-label="Spent by category" className="card bars-card" data-card="bars" data-period={period}>
      <div className="card-head">
        <h2 className="caps">Spent by category</h2>
        <PeriodPicker label="Spent by category period" value={period} options={BARS_PERIODS} onChange={changePeriod} tone="sand" />
      </div>
      <div className="bars-body">
        <div ref={plotRef} className="bars-plot">
          {chart && (
            <>
              <svg key={period} width={chart.width} height={chart.height} className="bars-svg" data-picked={pick !== null || undefined} aria-hidden="true">
                {chart.gridlines.map((line) => (
                  <g key={line.label}>
                    <line x1={chart.axisWidth} x2={chart.width} y1={line.y} y2={line.y} className="bars-grid" />
                    <text x={0} y={line.y} dominantBaseline="middle" className="bars-axis">
                      {line.label}
                    </text>
                  </g>
                ))}
                {chart.bars.map((bar, index) => (
                  <g key={index} className="bars-bar grow" data-picked={pick === index || undefined} style={{ animationDelay: `${index * 24}ms` }}>
                    {bar.stub ? (
                      <rect x={bar.x} y={bar.top} width={bar.width} height={chart.base - bar.top} rx={2} className="bars-stub" data-future={bar.future || undefined} />
                    ) : (
                      <>
                        <clipPath id={`bar-${period}-${index}`}>
                          <path d={outline(bar, chart.base)} />
                        </clipPath>
                        <g clipPath={`url(#bar-${period}-${index})`} className="bars-segs">
                          {bar.segments.map((segment, at) => (
                            <rect key={at} x={bar.x} y={segment.y} width={bar.width} height={segment.height} style={{ fill: categoryLook(segment.slice, categoriesById).fill }} />
                          ))}
                        </g>
                        <path d={outline(bar, chart.base)} className="bars-rest" />
                        {bar.broken && (
                          <>
                            <path
                              d={`M${bar.x - 2},${bar.broken.slashY + 3} L${bar.x + bar.width + 2},${bar.broken.slashY - 3} M${bar.x - 2},${bar.broken.slashY + 9} L${bar.x + bar.width + 2},${bar.broken.slashY + 3}`}
                              className="bars-slash"
                            />
                            <text x={bar.broken.labelX} y={bar.broken.labelY} textAnchor="middle" className="bars-spike">
                              {bar.broken.label}
                            </text>
                          </>
                        )}
                      </>
                    )}
                  </g>
                ))}
                {chart.labels.map((label) => (
                  <text
                    key={`${label.x}-${label.text}`}
                    x={label.x}
                    y={label.y}
                    textAnchor="middle"
                    className="bars-label"
                    data-strong={label.strong || undefined}
                    style={{ fontSize: label.size }}
                  >
                    {label.text}
                  </text>
                ))}
                {chart.pill && (
                  <g className="bars-pill">
                    <rect x={chart.pill.x} y={chart.pill.y} width={chart.pill.width} height={chart.pill.height} rx={10} />
                    <text x={chart.pill.x + chart.pill.width / 2} y={chart.pill.y + chart.pill.height / 2} dominantBaseline="central" textAnchor="middle">
                      {chart.pill.text}
                    </text>
                  </g>
                )}
              </svg>
              <div className="bars-hits" role="group" aria-label="Bars">
                {chart.bars.map((bar, index) => {
                  const bucket = buckets[index]!;
                  return (
                    <button
                      key={index}
                      ref={(element) => {
                        bars.current[index] = element;
                      }}
                      type="button"
                      className="bars-hit"
                      style={{ left: bar.slotX, width: bar.slotWidth, height: chart.base + 4 }}
                      tabIndex={index === tabStop ? 0 : -1}
                      aria-pressed={pick === index}
                      aria-label={`${bucket.head}, ${bucket.future ? 'still to come' : money(bucket.totalMinor)}`}
                      disabled={bucket.future}
                      onClick={() => choose(index)}
                      onFocus={() => setFocus(index)}
                      onKeyDown={(event) => walk(event, index)}
                    />
                  );
                })}
              </div>
            </>
          )}
        </div>
        <div className="bars-list">
          <div className="bars-head">
            <b className="bars-head-name">{head}</b>
            <b className="num">{money(total)}</b>
            {picked && (
              <button type="button" className="bars-clear press" aria-label={`Back to ${periodHead(spend, period)}`} onClick={() => choose(null)}>
                <Icon name="close" size={14} />
              </button>
            )}
          </div>
          {rows.length === 0 ? (
            <p className="bars-empty">Nothing spent</p>
          ) : (
            <ul className="bars-rows">
              {rows.map((slice) => {
                const look = categoryLook(slice, categoriesById);
                const cells = (
                  <>
                    <Bubble icon={look.icon} color={look.color} size={24} glyph={13} />
                    <span className="bars-row-name">{slice.kind === 'other' ? `Other, ${slice.count} more` : look.name}</span>
                    <span className="bars-row-share num">{shareLabel(slice.amountMinor, total)}</span>
                    <span className="bars-row-amount num">{money(slice.amountMinor)}</span>
                  </>
                );
                return (
                  <li key={slice.kind === 'other' ? 'other' : (slice.categoryId ?? 'none')}>
                    {slice.kind === 'other' ? (
                      <button type="button" className="bars-row bars-row-other press" aria-expanded={false} onClick={() => setOpened(true)}>
                        {cells}
                        <Glyph name="menu-down" size={18} />
                      </button>
                    ) : (
                      <div className="bars-row">{cells}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {opened && (
            <button type="button" className="bars-less press" aria-expanded={true} onClick={() => setOpened(false)}>
              Show less
              <Glyph name="menu-up" size={18} />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
