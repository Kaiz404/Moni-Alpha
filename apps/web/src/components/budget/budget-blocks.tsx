'use client';

import { budgetCalendar, monthName } from '@repo/core';
import { Page } from '@/components/shell/page';
import { Block } from '@/components/states/skeleton';
import { useViewPref } from '@/lib/view-prefs';
import { useQueryParams } from '@/components/ledger/use-query-param';
import type { Ledger } from '@/lib/ledger/use-ledger';
import { MonthNav, ViewSwitch } from './month-nav';

const GRID_LABEL = ['Category', 'Spent', 'Budget', 'Left', '', 'Last month', ''];
const GRID_COL = ['name', 'spent', 'budget', 'left', 'bar', 'last', 'more'];
const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function BudgetGridHead() {
  return (
    <div className="grid-head budget-row" role="row">
      {GRID_LABEL.map((label, index) => (
        <span key={index} role="columnheader" className="caps" data-col={GRID_COL[index]}>
          {label}
        </span>
      ))}
    </div>
  );
}

/** Budget's first load (W2-States): the header, card titles and column heads at once, a block for every value. */
export function BudgetBlocks({ ledger }: { ledger: Ledger }) {
  const [params, setParams] = useQueryParams();
  const [savedView, saveView] = useViewPref('budget_view');
  const linked = params.get('view');
  const view = linked === 'calendar' || linked === 'month' ? linked : savedView;
  const current = ledger.mounted ? ledger.calendar.monthKey(ledger.now) : null;
  const month = current && (params.get('month') ?? current);
  const setMonth = (next: string) => setParams({ month: next === current ? null : next });
  const monthNav = <MonthNav month={month} first={month ?? ''} current={current ?? ''} onChange={setMonth} />;
  const viewSwitch = <ViewSwitch view={view} onChange={(value) => {
        saveView(value);
        setParams({ view: null });
      }} />;
  return (
    <Page
      title="Budget"
      phone="tab"
      actions={
        <>
          {monthNav}
          {viewSwitch}
        </>
      }
    >
      <div className="ledger" data-screen="budget" aria-busy="true">
        <div className="ledger-main">
          <div className="phone-controls" data-only="phone">
            {viewSwitch}
            {monthNav}
          </div>
          <div className="budget-top">
            <RingCardBlocks month={month} />
            {view === 'month' && month === current && <BillsCardBlocks />}
          </div>
          {view === 'calendar' ? (
            month && <CalendarCardBlocks month={month} ledger={ledger} />
          ) : (
            <>
              <ByCategoryBlocks />
              <section className="card budgets-card" aria-label="Budgets" data-only="sidebar rail rail-one-column">
                <div className="card-head">
                  <h2 className="card-title">Budgets</h2>
                </div>
                <div className="budget-grid" role="grid" aria-label="Budgets by category">
                  <BudgetGridHead />
                  {Array.from({ length: 8 }, (_, index) => (
                    <div key={index} className="grid-row budget-row" role="row" data-block="budget-row">
                      <span role="rowheader" className="row-name">
                        <Block shape="circle" h={36} />
                        <Block w={index % 3 === 0 ? 132 : 104} h={15} />
                      </span>
                      <span role="gridcell" className="num" data-col="spent">
                        <Block w={72} h={15} />
                      </span>
                      <span role="gridcell" className="budget-cell" data-col="budget">
                        <Block w={60} h={15} />
                      </span>
                      <span role="gridcell" className="num" data-col="left">
                        <Block w={72} h={15} />
                      </span>
                      <span role="gridcell" className="bar-cell" data-col="bar">
                        <Block h={8} />
                      </span>
                      <span role="gridcell" className="num" data-col="last">
                        <Block w={64} h={15} />
                      </span>
                      <span />
                    </div>
                  ))}
                  <div className="grid-total budget-row" role="row" data-block="budget-total">
                    <span className="row-text">
                      <b>Total</b>
                      <Block w={150} h={15} />
                    </span>
                    <span className="num" data-col="spent">
                      <Block w={80} h={15} />
                    </span>
                    <span className="budget-cell" data-col="budget">
                      <Block w={64} h={15} />
                    </span>
                    <span data-col="left" />
                    <span data-col="bar" />
                    <span className="num" data-col="last">
                      <Block w={72} h={15} />
                    </span>
                    <span />
                  </div>
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </Page>
  );
}

function RingCardBlocks({ month }: { month: string | null }) {
  return (
    <section className="card ring-card" aria-label="Spent" data-block="ring-card">
      <div className="spend-ring" data-block="spend-ring">
        <span className="ring-wait" aria-hidden="true">
          <Block shape="circle" h={198} />
        </span>
        <div className="ring-centre">
          <Block w={104} h={28} />
          <Block w={64} h={13} style={{ marginTop: 6 }} />
        </div>
      </div>
      <div className="ring-words">
        <span className="caps">{month ? `Spent in ${monthName(month)}` : 'Spent'}</span>
        <span className="ring-headline">
          <Block w={170} h={24} />
        </span>
        <span className="ring-sub">
          <Block w={150} h={14} />
        </span>
      </div>
    </section>
  );
}

function BillsCardBlocks() {
  return (
    <section className="card bills-card" aria-label="Bills">
      <div className="card-head">
        <h2 className="card-title">Bills</h2>
      </div>
      <ul className="bills-list">
        {[96, 76, 108].map((width, index) => (
          <li key={index} className="bill-row" data-block="bill-row">
            <Block shape="circle" h={30} />
            <b>
              <Block w={width} h={15} />
            </b>
            <span className="bill-meta">
              <Block w={112} h={13} />
            </span>
            <span className="bill-amount">
              <Block w={68} h={15} style={{ marginLeft: 'auto' }} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The phone's By category: a block where each row's ring, name and amount land. */
function ByCategoryBlocks() {
  return (
    <section className="card by-category" aria-label="By category" data-only="phone">
      <div className="section-head">
        <h2 className="card-title">By category</h2>
      </div>
      <div className="by-category-rows">
        {Array.from({ length: 5 }, (_, index) => (
          <span key={index} className="by-category-row" data-block="by-category-row">
            <Block shape="circle" h={36} />
            <b>
              <Block w={index % 2 ? 96 : 124} h={15} />
            </b>
            <span className="by-category-amount">
              <Block w={84} h={15} />
            </span>
          </span>
        ))}
      </div>
    </section>
  );
}

function CalendarCardBlocks({ month, ledger }: { month: string; ledger: Ledger }) {
  const days = budgetCalendar({ month, throughDay: 0, spend: [], categoriesById: {}, paceMinor: null, bills: [], calendar: ledger.calendar }).length;
  return (
    <div className="budget-cal-view">
      <section className="card budget-cal-card" aria-label={`${monthName(month)} calendar`}>
        <div className="budget-cal-head">
          <span className="caps">{monthName(month)}</span>
          <Block w={80} h={13} />
        </div>
        <div className="budget-cal-grid" role="grid">
          {WEEK.map((day, index) => (
            <span key={index} className="budget-cal-dow" role="columnheader">
              {day}
            </span>
          ))}
          {Array.from({ length: days }, (_, index) => (
            <Block key={index} shape="box" h={0} style={{ height: 'auto', aspectRatio: '1', borderRadius: 11 }} />
          ))}
        </div>
      </section>
    </div>
  );
}
