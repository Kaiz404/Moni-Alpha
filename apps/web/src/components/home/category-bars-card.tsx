'use client';

import {
  SPEND_PERIODS,
  amountsBetween,
  barAt,
  categoryBarChart,
  categoryBuckets,
  foldSlices,
  formatMoney,
  periodDays,
  periodHead,
  shareLabel,
  totalOf,
  type CategoryBar,
  type CategoryLedger,
  type CategorySlice,
  type FinanceCategory,
  type SpendPeriod,
} from '@repo/core';
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type Ref } from 'react';
import { flushSync } from 'react-dom';
import { Icon } from '@/components/icon';
import { useSize } from '@/components/ledger/chart-parts';
import { Bubble, Glyph } from '@/components/ledger/glyph';
import { Block } from '@/components/states/skeleton';
import { categoryLook } from '@/lib/home-charts';
import { PeriodPicker } from './period-picker';
import { prefersReducedMotion } from '@/lib/dom';
import { useViewPref } from '@/lib/view-prefs';

const LIST_MOST = 6;
const ROW_HEIGHT = 34;
/** A press that moves this far sideways is a drag over the bars. */
const DRAG_PX = 6;
/** How far the plot must move under a picked bar before that counts as a scroll. */
const SCROLLED_PX = 8;

/** `held` bars stay until they are let go; one the mouse only points at leaves with it. */
type Pick = { index: number; held: boolean };

export type CategoryBarsHandle = {
  /** Every category of `period`, nothing picked, scrolled into view: the hero's Spent side. */
  showAll: (period: SpendPeriod) => void;
};

/** The bar's outline: square at the base, its top corners rounded. */
function outline(bar: CategoryBar, base: number): string {
  const { x, width, top, radius } = bar;
  return `M${x},${base} V${top + radius} Q${x},${top} ${x + radius},${top} H${x + width - radius} Q${x + width},${top} ${x + width},${top + radius} V${base} Z`;
}

/**
 * Spent by category (#172, SX7-31 and SX7-40 to SX7-56): stacked bars over the card's own period, nothing
 * picked at first. The mouse over a bar lists its breakdown until it leaves; a click, Enter, the arrow keys
 * or a drag pick one that stays. The x, a second click, Esc, a scroll, a press elsewhere, the mouse leaving
 * the card and focus leaving it go back to the whole period. A new period drops the pick. While `loading`,
 * the title and period picker are live and blocks hold the plot and a full list, so the card keeps its size.
 */
export function CategoryBarsCard({
  spend,
  categoriesById,
  currency,
  loading = false,
  ref,
}: {
  spend: CategoryLedger;
  categoriesById: Readonly<Record<string, FinanceCategory>>;
  currency: string;
  loading?: boolean;
  ref?: Ref<CategoryBarsHandle>;
}) {
  const [saved, save] = useViewPref('home_categories');
  // The hero's period while its Other has opened the card on it; a pick here goes back to the saved one.
  const [shown, setShown] = useState<SpendPeriod | null>(null);
  const period = shown ?? saved;
  const [chosen, setChosen] = useState<Pick | null>(null);
  const [opened, setOpened] = useState(false);
  const [focus, setFocus] = useState<number | null>(null);
  const [plotRef, size] = useSize<HTMLDivElement>();
  const bars = useRef<(HTMLButtonElement | null)[]>([]);
  const card = useRef<HTMLElement>(null);
  const hits = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const press = useRef<{ x: number; dragging: boolean } | null>(null);
  const dragged = useRef(false);
  // The bar the mouse last pointed at, so a resting mouse never takes back what the keys picked.
  const pointed = useRef<number | null>(null);
  const pick = chosen?.index ?? null;
  const wide = size.width > 420;
  const buckets = useMemo(() => categoryBuckets(spend, period), [spend, period]);
  const chart = useMemo(
    () => (size.width > 0 ? categoryBarChart({ buckets, pick, currency, width: size.width, height: wide ? 196 : 150 }) : null),
    [buckets, pick, currency, size.width, wide],
  );
  const picked = pick === null ? null : (buckets[pick] ?? null);
  const whole = useMemo(() => {
    const { start, end } = periodDays(spend, period);
    return amountsBetween(spend, start, end);
  }, [spend, period]);
  const amounts = picked ? picked.amounts : whole;
  const total = totalOf(amounts);
  const head = picked ? picked.head : periodHead(spend, period);
  const money = (minor: number) => formatMoney(minor, currency);

  const clear = () => setChosen(null);
  const toggle = (index: number) => setChosen((current) => (current?.held && current.index === index ? null : { index, held: true }));
  const show = (next: SpendPeriod, all: boolean) => {
    if (!all) save(next);
    setShown(all ? next : null);
    clear();
    setFocus(null);
    setOpened(all);
  };
  useImperativeHandle(ref, () => ({
    showAll: (next) => {
      flushSync(() => show(next, true));
      card.current?.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start',
      });
      title.current?.focus({ preventScroll: true });
    },
  }));

  const anyPick = chosen !== null;
  useEffect(() => {
    if (!anyPick) return;
    const plotTop = () => hits.current?.getBoundingClientRect().top ?? 0;
    const top = plotTop();
    const onScroll = () => {
      if (Math.abs(plotTop() - top) >= SCROLLED_PX) clear();
    };
    const onPress = (event: globalThis.PointerEvent) => {
      if (!card.current?.contains(event.target as Node)) clear();
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') clear();
    };
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    document.addEventListener('pointerdown', onPress, true);
    document.addEventListener('keydown', onKey);
    window.addEventListener('blur', clear);
    return () => {
      document.removeEventListener('scroll', onScroll, true);
      document.removeEventListener('pointerdown', onPress, true);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', clear);
    };
  }, [anyPick]);

  const barUnder = (event: PointerEvent<HTMLElement>): number | null => {
    if (!chart) return null;
    const index = barAt(chart, event.clientX - event.currentTarget.getBoundingClientRect().left);
    return index !== null && buckets[index]?.future ? null : index;
  };
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const under = barUnder(event);
    if (press.current && event.buttons) {
      if (!press.current.dragging && Math.abs(event.clientX - press.current.x) < DRAG_PX) return;
      press.current.dragging = true;
      dragged.current = true;
      if (under !== null) setChosen((current) => (current?.held && current.index === under ? current : { index: under, held: true }));
      return;
    }
    // A browser also sends a move when the page shifts under a still mouse; that is not pointing.
    if (event.pointerType !== 'mouse' || (!event.movementX && !event.movementY)) return;
    if (under === pointed.current) return;
    pointed.current = under;
    setChosen((current) => (current?.held ? current : under === null ? null : { index: under, held: false }));
  };
  const letGo = () => {
    press.current = null;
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
      clear();
      return;
    }
    if (to === null) return;
    event.preventDefault();
    setFocus(to);
    setChosen({ index: to, held: true });
    bars.current[to]?.focus({ preventScroll: true });
  };
  const tabStop = focus ?? pick ?? buckets.findIndex((bucket) => bucket.current);

  // A picked bar never lists more rows than its period, so the card keeps its size.
  const rowsMost = loading ? LIST_MOST : opened && whole.length > LIST_MOST ? whole.length + 1 : Math.min(whole.length, LIST_MOST);
  const folds = amounts.length > LIST_MOST;
  const rows: CategorySlice[] = opened ? amounts.map((amount) => ({ kind: 'category', ...amount })) : foldSlices(amounts, LIST_MOST);

  return (
    <section
      ref={card}
      aria-label="Spent by category"
      className="card bars-card"
      data-card="bars"
      data-period={period}
      aria-busy={loading || undefined}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse' && !press.current) clear();
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) clear();
      }}
    >
      <div className="card-head">
        <h2 ref={title} tabIndex={-1} className="caps">Spent by category</h2>
        <PeriodPicker label="Spent by category period" value={period} options={SPEND_PERIODS} onChange={(next) => show(next, false)} tone="sand" />
      </div>
      <div className="bars-body">
        <div ref={plotRef} className="bars-plot" data-block="bars-plot">
          {loading && <Block h={(wide ? 196 : 150) + 4} shape="card" />}
          {!loading && chart && (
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
              <div
                ref={hits}
                className="bars-hits"
                role="group"
                aria-label="Bars"
                onPointerDown={(event) => {
                  dragged.current = false;
                  if (event.button === 0) press.current = { x: event.clientX, dragging: false };
                }}
                onPointerMove={onPointerMove}
                onPointerUp={letGo}
                onPointerCancel={letGo}
                onPointerLeave={(event) => {
                  letGo();
                  if (event.pointerType !== 'mouse') return;
                  pointed.current = null;
                  setChosen((current) => (current?.held ? current : null));
                }}
              >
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
                      aria-pressed={chosen?.held === true && pick === index}
                      aria-label={`${bucket.head}, ${bucket.future ? 'still to come' : money(bucket.totalMinor)}`}
                      disabled={bucket.future}
                      onClick={(event) => {
                        // The click a mouse drag ends in is the drag's, not a second click.
                        if (event.detail > 0 && dragged.current) return;
                        toggle(index);
                      }}
                      onFocus={() => setFocus(index)}
                      onKeyDown={(event) => walk(event, index)}
                    />
                  );
                })}
              </div>
            </>
          )}
        </div>
        <div className="bars-list" style={{ minHeight: 40 + Math.max(rowsMost * ROW_HEIGHT, 40) }}>
          {loading ? (
            <BarsListBlocks />
          ) : (
            <>
              <div className="bars-head" data-block="bars-head">
                <b className="bars-head-name">{head}</b>
                <b className="num">{money(total)}</b>
                {chosen?.held && (
                  <button type="button" className="bars-clear press" aria-label={`Back to ${periodHead(spend, period)}`} onClick={clear}>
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
                          <button type="button" className="bars-row bars-row-other press" data-block="bars-row" aria-expanded={false} onClick={() => setOpened(true)}>
                            {cells}
                            <Glyph name="menu-down" size={18} />
                          </button>
                        ) : (
                          <div className="bars-row" data-block="bars-row">{cells}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              {opened && folds && (
                <button type="button" className="bars-less press" aria-expanded={true} onClick={() => setOpened(false)}>
                  Show less
                  <Glyph name="menu-up" size={18} />
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function BarsListBlocks() {
  return (
    <>
      <div className="bars-head" data-block="bars-head">
        <Block w={96} h={13} />
        <Block w={72} h={13} style={{ marginLeft: 'auto' }} />
      </div>
      <ul className="bars-rows" aria-hidden="true">
        {[104, 88, 120, 76, 96, 70].map((width) => (
          <li key={width}>
            <div className="bars-row" data-block="bars-row">
              <Block h={24} shape="circle" />
              <Block w={width} h={12} />
              <Block w={56} h={13} style={{ marginLeft: 'auto' }} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
