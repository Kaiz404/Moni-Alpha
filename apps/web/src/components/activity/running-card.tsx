'use client';

import {
  buildMoneyMonth,
  changePhrase,
  comparisonFor,
  countsAsIncome,
  flowChart,
  formatMoney,
  monthName,
  rangeLabel,
  runningChart,
  shiftMonth,
  type ChartBox,
  type FlowSeries,
} from '@repo/core';
import { useMemo, type ReactNode } from 'react';
import { AxisLabels, Callout, ChartEmpty, TickRow, emptyLabels, useHoverDay, useSize } from '@/components/ledger/chart-parts';
import type { Ledger } from '@/lib/ledger/use-ledger';

/** The range chart's top gridline sits under the two-line callout. */
const FLOW_TOP = 62;

/**
 * Activity's chart card. With no range picked it is W2-Activity's chart: this month's running spend against
 * last month's, dashed, with the budget line. With a range picked it draws that range like the phone's
 * Activity: Spent and Money in per day, week, month or year of `series`, over the rows the list shows.
 * The Dates chip stays in the header through the swap.
 */
export function RunningCard({ ledger, series, dates }: { ledger: Ledger; series: FlowSeries | null; dates: ReactNode }) {
  const { month, money, currency, now, calendar, transactions } = ledger;
  const previousMonth = shiftMonth(month.month, -1);
  const previous = useMemo(() => buildMoneyMonth(money, { month: previousMonth, currency, now, calendar }), [money, previousMonth, currency, now, calendar]);
  const [ref, size] = useSize<HTMLDivElement>();
  const box: ChartBox = { width: size.width, height: Math.max(size.height - 22, 80), axis: size.width < 480 ? 48 : 64, top: 48, bottom: 2 };
  const chart = useMemo(
    () =>
      runningChart({
        month: month.month,
        daily: month.daily,
        throughDay: month.throughDay,
        previousDaily: previous.daily,
        budget: month.budgetMinor,
        currency,
        box,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- box follows size
    [month, previous, currency, size.width, size.height],
  );
  const flow = useMemo(
    () => (series ? flowChart({ buckets: series.buckets, currency, box: { ...box, top: FLOW_TOP } }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- box follows size
    [series, currency, size.width, size.height],
  );
  const [hover, handlers] = useHoverDay(chart.days);
  const slots = useMemo(() => (flow?.slots ?? []).map((slot, index) => ({ ...slot, index, x: slot.centre })), [flow]);
  const [hoverSlot, slotHandlers] = useHoverDay(slots);
  const comparison = comparisonFor(month.month, now, calendar);
  const before = previous.cumulative[Math.min(month.throughDay, previous.daysInMonth)] ?? 0;
  const phrase = changePhrase(month.spentMinor, before, comparison, currency);
  const incomeMinor = series
    ? series.inMinor
    : transactions
        .filter((transaction) => transaction.currency === currency && countsAsIncome(transaction) && calendar.monthKey(transaction.transactionDate) === month.month)
        .reduce((sum, transaction) => sum + Number(transaction.amountMinor), 0);
  const name = monthName(month.month);
  const [amount, ...rest] = phrase?.split(' ') ?? [];
  const more = rest[0] === 'more';
  // W2-Empty, Activity with no transactions: the card stays, flat, and says what will draw here.
  const blank = ledger.loaded && transactions.length === 0;
  const shape = series ? `${series.range.from}:${series.range.to}` : 'month';
  const held = hoverSlot && series ? series.buckets[hoverSlot.index] : null;

  return (
    <section
      aria-label={series ? `Spent and money in, ${series.label}` : `Spent this month against ${monthName(previousMonth)}`}
      className="card running-card"
      data-range={series ? shape : undefined}
    >
      <div className="running-head">
        {series ? (
          <div key={shape} className="running-titles fade-swap">
            <span className="caps">{series.label}</span>
            <span className="running-total-line">
              <span className="running-total num" data-spent-minor={series.spentMinor}>
                {formatMoney(series.spentMinor, currency)}
              </span>
              <span className="running-change">spent</span>
            </span>
          </div>
        ) : (
          <div key={shape} className="running-titles fade-swap">
            <span className="caps">Spent in {name} so far</span>
            <span className="running-total-line">
              <span className="running-total num" data-spent-minor={month.spentMinor}>
                {formatMoney(month.spentMinor, currency)}
              </span>
              {phrase && (
                <span className="running-change num">
                  {phrase.startsWith('Same') ? (
                    phrase
                  ) : (
                    <>
                      <b data-tone={more ? 'over' : 'good'}>
                        {amount} {rest[0]}
                      </b>{' '}
                      {rest.slice(1).join(' ')}
                    </>
                  )}
                </span>
              )}
            </span>
          </div>
        )}
        <div className="running-side">
          {dates}
          <span className="running-in num" data-in-minor={incomeMinor}>
            Money in <b>+{formatMoney(incomeMinor, currency)}</b>
          </span>
        </div>
      </div>
      <div ref={ref} className="running-plot">
        {size.width > 0 && series && flow ? (
          <div
            key={shape}
            className="chart-area fade-swap"
            role="img"
            aria-label={`${series.label}: spent ${formatMoney(series.spentMinor, currency)}, money in ${formatMoney(series.inMinor, currency)}.`}
            {...slotHandlers}
          >
            <svg width={box.width} height={box.height} className="chart-svg" aria-hidden="true">
              {hoverSlot && <rect x={hoverSlot.x + 1} y={flow.grid.top - 4} width={Math.max(hoverSlot.width - 2, 2)} height={flow.grid.base - flow.grid.top + 4} rx={8} className="today-band" />}
              {flow.rows.map((y, index) => (
                <line key={index} x1={flow.grid.left} x2={flow.grid.right} y1={y} y2={y} className={index === 0 ? 'grid-solid' : 'grid-dashed'} />
              ))}
              {flow.slots.map((slot, index) => (
                <g key={slot.key} className="grow" style={{ animationDelay: `${index * 14}ms` }}>
                  {slot.spent && <rect x={slot.spent.x} y={slot.spent.top} width={slot.spent.width} height={flow.grid.base - slot.spent.top} rx={Math.min(slot.spent.width / 2, 6)} ry={Math.min(slot.spent.width / 2, 6, (flow.grid.base - slot.spent.top) / 2)} className="bar" />}
                  {slot.moneyIn && <rect x={slot.moneyIn.x} y={slot.moneyIn.top} width={slot.moneyIn.width} height={flow.grid.base - slot.moneyIn.top} rx={Math.min(slot.moneyIn.width / 2, 6)} ry={Math.min(slot.moneyIn.width / 2, 6, (flow.grid.base - slot.moneyIn.top) / 2)} className="bar-in" />}
                </g>
              ))}
              {hoverSlot && <line x1={hoverSlot.x + hoverSlot.width / 2} x2={hoverSlot.x + hoverSlot.width / 2} y1={FLOW_TOP - 6} y2={hoverSlot.top - 4} className="guide" />}
            </svg>
            <AxisLabels labels={flow.labels} axis={box.axis} />
            {hoverSlot && held && (
              <Callout
                x={hoverSlot.centre}
                width={box.width}
                date={rangeLabel(held, now, calendar)}
                value={`Spent ${formatMoney(held.spentMinor, currency)}`}
                second={`Money in ${formatMoney(held.inMinor, currency)}`}
              />
            )}
            <div style={{ position: 'absolute', left: 0, right: 0, top: box.height + 6 }}>
              <TickRow ticks={flow.ticks} />
            </div>
          </div>
        ) : size.width > 0 ? (
          <div
            key={shape}
            className="chart-area"
            role="img"
            aria-label={`${name} so far: spent ${formatMoney(month.spentMinor, currency)}${month.budgetMinor === null ? '' : ` against a ${formatMoney(month.budgetMinor, currency, { whole: true })} budget`}. ${monthName(previousMonth)} spent ${formatMoney(previous.spentMinor, currency)} in all.`}
            {...handlers}
          >
            <svg width={box.width} height={box.height} className="chart-svg" aria-hidden="true">
              {(blank ? [chart.rows[0]!, chart.rows.at(-1)!] : chart.rows).map((y, index) => (
                <line key={index} x1={chart.grid.left} x2={chart.grid.right} y1={y} y2={y} className={index === 0 ? 'grid-solid' : 'grid-dashed'} />
              ))}
              {chart.budget && <line x1={chart.grid.left} x2={chart.grid.right} y1={chart.budget.y} y2={chart.budget.y} className="budget-line" />}
              {chart.area && <path d={chart.area} className="area" />}
              {!blank && chart.previous.length > 0 && <polyline points={chart.previous.map((point) => `${point.x},${point.y}`).join(' ')} className="previous-line" />}
              {chart.line.length > 0 && <polyline points={chart.line.map((point) => `${point.x},${point.y}`).join(' ')} pathLength={1} className="spend-line draw" />}
              {!blank && chart.line.at(-1) && <circle cx={chart.line.at(-1)!.x} cy={chart.line.at(-1)!.y} r={5} className="hover-dot" />}
              {hover && (
                <>
                  <line x1={hover.x} x2={hover.x} y1={38} y2={hover.y} className="guide" />
                  {hover.previousY !== null && <circle cx={hover.x} cy={hover.previousY} r={5} className="hollow-dot" />}
                  <circle cx={hover.x} cy={hover.y} r={6} className="hover-dot" />
                </>
              )}
            </svg>
            <AxisLabels labels={blank ? emptyLabels(chart.labels, currency) : chart.labels} axis={box.axis} />
            {blank && <ChartEmpty>Your spending draws a line here, day by day, against an even pace.</ChartEmpty>}
            {chart.budget && (
              <span className="budget-label num" style={{ left: chart.grid.left + 8, top: chart.budget.y - 19 }}>
                {chart.budget.text}
              </span>
            )}
            {hover && <Callout x={hover.x} width={box.width} date={hover.date} value={hover.value} />}
            <div style={{ position: 'absolute', left: 0, right: 0, top: box.height + 6 }}>
              <TickRow ticks={chart.ticks} />
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
