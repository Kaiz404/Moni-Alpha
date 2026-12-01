'use client';

import {
  CHART_RANGES,
  dailyChart,
  monthName,
  paceChart,
  rangeDailyChart,
  rangePaceChart,
  spendIndex,
  spentTitle,
  type ChartBox,
  type ChartRange,
} from '@repo/core';
import { useEffect, useMemo } from 'react';
import { AxisLabels, Callout, ChartEmpty, TickRow, emptyLabels, useHoverDay, useSize } from '@/components/ledger/chart-parts';
import type { Ledger } from '@/lib/ledger/use-ledger';

export type SpentMode = 'pace' | 'daily';

/**
 * "Spent in October": Pace or Daily over a range, a tooltip only under the pointer, then what's left
 * (W2-Home). 1M is the calendar month against its budget; the other ranges end today, as the phone's do.
 */
export function SpentCard({
  ledger,
  mode,
  onMode,
  range,
  onRange,
  firstRun,
}: {
  ledger: Ledger;
  mode: SpentMode;
  onMode: (mode: SpentMode) => void;
  range: ChartRange;
  onRange: (range: ChartRange) => void;
  firstRun: boolean;
}) {
  const { month, transactions, now, currency, calendar } = ledger;
  const [ref, size] = useSize<HTMLDivElement>();
  const box: ChartBox = { width: size.width, height: Math.max(size.height - 22, 60), axis: size.width < 480 ? 44 : 56, top: 14, bottom: 8 };
  const name = monthName(month.month);
  const title = spentTitle(range, month.month);
  const index = useMemo(() => spendIndex({ now, transactions, currency, calendar }), [now, transactions, currency, calendar]);
  const pace = useMemo(
    () =>
      range === '1m'
        ? paceChart({ month: month.month, daily: month.daily, throughDay: month.throughDay, budget: month.budgetMinor, currency: month.currency, box })
        : rangePaceChart({ index, range, currency, box }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- box is rebuilt each render from size
    [month, index, range, currency, size.width, size.height],
  );
  const daily = useMemo(
    () =>
      range === '1m'
        ? dailyChart({
            month: month.month,
            daily: month.daily,
            throughDay: month.throughDay,
            evenPace: month.evenPaceMinor,
            safePerDay: month.left?.perDayMinor ?? null,
            isCurrent: month.isCurrent,
            currency: month.currency,
            box,
          })
        : rangeDailyChart({ index, range, currency, box }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- box is rebuilt each render from size
    [month, index, range, currency, size.width, size.height],
  );
  const [hover, hoverHandlers] = useHoverDay(mode === 'pace' ? pace.days : daily.days);
  useEffect(() => hoverHandlers.onPointerLeave(), [mode, range]); // eslint-disable-line react-hooks/exhaustive-deps

  const line = month.words.homeLine ?? (month.budgetMinor === null ? `Set ${name}'s budget to see what's safe to spend.` : null);
  const ready = size.width > 0;

  return (
    <section aria-label={title} className="card spent-card" data-card="spent" data-range={range}>
      <div className="card-head">
        <span className="caps" data-spent-title>
          {title}
        </span>
        <span className="card-head-end">
          <span className="toggle" role="radiogroup" aria-label="Chart">
            <span className="toggle-pill" aria-hidden="true" data-at={mode} />
            <button type="button" role="radio" aria-checked={mode === 'pace'} onClick={() => onMode('pace')}>
              Pace
              <span className="kbd kbd-inline" data-only="sidebar rail rail-one-column">
                P
              </span>
            </button>
            <button type="button" role="radio" aria-checked={mode === 'daily'} onClick={() => onMode('daily')}>
              Daily
              <span className="kbd kbd-inline" data-only="sidebar rail rail-one-column">
                D
              </span>
            </button>
          </span>
        </span>
      </div>
      <div ref={ref} className="spent-plot">
        {ready && (
          <div
            key={`${mode}-${range}`}
            className="chart-area fade-swap"
            role="img"
            aria-label={
              range !== '1m'
                ? `${title}, ${mode === 'pace' ? `${pace.days.at(-1)?.value ?? 'nothing'} in all` : `${daily.bars.length} bars`}.`
                : mode === 'pace'
                  ? `Spent so far in ${name}, ${pace.days.at(-1)?.value ?? 'nothing'}${pace.budget ? `, against the ${pace.labels.find((label) => label.tone === 'mint')?.text} budget. Dashed line is an even pace` : ''}.`
                  : `Daily spending, 1 to ${month.throughDay} ${name}.`
            }
            {...hoverHandlers}
          >
            {mode === 'pace' ? (
              <svg width={box.width} height={box.height} className="chart-svg" aria-hidden="true">
                <line x1={pace.grid.left} x2={pace.grid.right} y1={pace.grid.top} y2={pace.grid.top} className="grid-solid" />
                {!firstRun && <line x1={pace.grid.left} x2={pace.grid.right} y1={pace.grid.middle} y2={pace.grid.middle} className="grid-dashed" />}
                <line x1={pace.grid.left} x2={pace.grid.right} y1={pace.grid.base} y2={pace.grid.base} className="grid-solid" />
                {!firstRun && <path d={pace.area} className="area" />}
                {pace.evenPace && <line {...pace.evenPace} className="even-pace" />}
                {!firstRun && (
                  <polyline points={pace.line.map((point) => `${point.x},${point.y}`).join(' ')} pathLength={1} className="spend-line draw" />
                )}
                {pace.budget && <circle cx={pace.budget.x} cy={pace.budget.y} r={5} className="budget-dot" />}
                {hover && (
                  <>
                    <line x1={hover.x} x2={hover.x} y1={38} y2={hover.y} className="guide" />
                    <circle cx={hover.x} cy={hover.y} r={5.5} className="hover-dot" />
                  </>
                )}
              </svg>
            ) : (
              <svg width={box.width} height={box.height} className="chart-svg" aria-hidden="true">
                {daily.today && <rect x={daily.today.x} y={daily.grid.top + 20} width={daily.today.width} height={daily.grid.base - daily.grid.top - 20} rx={8} className="today-band" />}
                <line x1={daily.grid.left} x2={daily.grid.right} y1={daily.grid.top} y2={daily.grid.top} className="grid-dashed" />
                <line x1={daily.grid.left} x2={daily.grid.right} y1={daily.grid.base} y2={daily.grid.base} className="grid-solid" />
                {daily.bars.map((bar, index) => (
                  <g key={index} className="grow" style={{ animationDelay: `${index * 14}ms` }} data-hover={hover?.day === index + 1 || undefined}>
                    <rect x={bar.x} y={bar.top} width={bar.width} height={daily.grid.base - bar.top} rx={bar.width / 2} className="bar" />
                    {bar.overTop !== null && daily.evenPaceY !== null && (
                      <rect x={bar.x} y={bar.top} width={bar.width} height={daily.evenPaceY - bar.top} rx={bar.width / 2} className="bar-over" />
                    )}
                  </g>
                ))}
                {daily.safe && <line x1={daily.safe.x} x2={daily.safe.x} y1={daily.safe.top} y2={daily.safe.top + daily.safe.height} className="safe" />}
                {daily.evenPaceY !== null && <line x1={daily.grid.left} x2={daily.grid.right} y1={daily.evenPaceY} y2={daily.evenPaceY} className="pace-line" />}
              </svg>
            )}
            <AxisLabels labels={firstRun ? emptyLabels(mode === 'pace' ? pace.labels : daily.labels, month.currency) : mode === 'pace' ? pace.labels : daily.labels} axis={box.axis} />
            {mode === 'pace' && pace.budget && (
              <span className="chart-caption" style={{ top: pace.grid.top - 26 }}>
                Budget
              </span>
            )}
            {firstRun && <ChartEmpty>Your spending draws a line here, day by day, against an even pace.</ChartEmpty>}
            {hover && <Callout x={hover.x} width={box.width} date={hover.date} value={hover.value} />}
            <div style={{ position: 'absolute', left: 0, right: 0, top: box.height + 6 }}>
              <TickRow ticks={mode === 'pace' ? pace.ticks : daily.ticks} />
            </div>
          </div>
        )}
      </div>
      <div className="spent-foot">
        {/* The line belongs to 1M; on other ranges it keeps its room so the chart does not resize. */}
        {line && (
          <p className="spent-line num" aria-hidden={range !== '1m' || undefined} data-off={range !== '1m' || undefined}>
            {line}
          </p>
        )}
        {!firstRun && (
          <div className="seg-tabs seg-tabs-compact" role="radiogroup" aria-label="Time range">
            {CHART_RANGES.map((option) => (
              <button key={option.value} type="button" role="radio" aria-checked={option.value === range} onClick={() => onRange(option.value)}>
                {option.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
