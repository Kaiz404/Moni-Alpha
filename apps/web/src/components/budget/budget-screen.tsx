'use client';

import {
  addDays,
  budgetCalendar,
  calendarDayLine,
  calendarPace,
  compactAmount,
  daysBetween,
  dayOfMonth,
  firstDayOf,
  formatMoney,
  lastDayOf,
  monthName,
  monthShort,
  parseDayKey,
  planCategoryBudgets,
  budgetsFromSpending,
  setAsideLabel,
  monthSpend,
  shiftMonth,
  transactionRow,
  weekdayShort,
  type BudgetInput,
  type CalendarTile,
} from '@repo/core';
import { legacyColor, type MinorAmount } from '@repo/types';
import Link from 'next/link';
import { useState } from 'react';
import { AskMoniMark, Cat } from '@/components/brand';
import { MonthField } from '@/components/controls/date-picker';
import { SidePanel } from '@/components/ledger/side-panel';
import { Page } from '@/components/shell/page';
import { useShellApi } from '@/components/shell/shell-context';
import { showToast } from '@/components/shell/shell-store';
import { useLayout } from '@/components/shell/use-layout';
import { Bubble, Glyph } from '@/components/ledger/glyph';
import { PanelField, PhoneField } from '@/components/home/home-field';
import { TxnRow } from '@/components/ledger/txn-row';
import { useQueryParams, useStepBack } from '@/components/ledger/use-query-param';
import { useScreenKeys } from '@/lib/screen-keys';
import { parseBudgetDraft, type BudgetLine } from '@/lib/budget-view';
import { applyPlan, budgetRowsNow, commit, planContext } from '@/lib/ledger/commit';
import { useLedger, type Ledger } from '@/lib/ledger/use-ledger';
import { saveMonthlyTotal } from '@/lib/budget-save';
import { startBudgetAsk } from '@/components/chat/budget-ask';
import { BudgetEditor, type BudgetEdit } from './budget-editor';
import { CategoryPane } from './category-pane';
import { SpendRing } from './spend-ring';
import { useBudget, type BudgetData } from './use-budget';
import '@/components/ledger/ledger.css';
import '@/components/ledger/table-pane.css';
import './budget.css';

export function BudgetScreen() {
  const ledger = useLedger();
  if (!ledger.loaded) {
    return (
      <Page title="Budget" phone="tab">
        <div className="ledger" aria-busy="true">
          <div className="ledger-main">
            <div className="card skeleton" style={{ height: 236 }} />
            <div className="card skeleton" style={{ height: 420 }} />
          </div>
        </div>
      </Page>
    );
  }
  return <BudgetLoaded ledger={ledger} />;
}

function wholeText(minor: number | null): string {
  return minor ? String(Math.floor(minor / 100)) : '';
}

function BudgetLoaded({ ledger }: { ledger: Ledger }) {
  const phone = useLayout() === 'phone';
  const [params, setParams] = useQueryParams();
  const [setup, setSetup] = useState(false);
  const data = useBudget(ledger, params.get('month'), setup);
  const view = params.get('view') === 'calendar' ? 'calendar' : 'month';
  const [edit, setEdit] = useState<BudgetEdit | null>(null);
  const [totalDraft, setTotalDraft] = useState<string | null>(null);
  const { pane, run } = useShellApi();
  const { money, table, month, current, history } = data;
  const currency = ledger.currency;
  const lines = [...table.budgeted, ...table.unbudgeted];
  const selectedId = params.get('category');
  const selected = lines.find((line) => line.categoryId === selectedId) ?? null;
  const index = selected ? lines.indexOf(selected) : -1;
  const editable = month === current;
  const showTable = data.hasBudgets || setup;

  const select = (categoryId: string | null) => {
    if (edit && edit.categoryId !== categoryId) setEdit(null);
    setParams({ category: categoryId }, categoryId && !selectedId ? 'push' : 'replace');
  };
  const close = useStepBack(Boolean(selected), () => select(null));
  /** Picking the open category again closes its pane. */
  const pick = (categoryId: string) => select(categoryId === selectedId ? null : categoryId);
  const move = (by: 1 | -1) => {
    if (!lines.length) return;
    const next = index < 0 ? (by === 1 ? 0 : lines.length - 1) : Math.min(lines.length - 1, Math.max(0, index + by));
    select(lines[next]!.categoryId);
  };
  const startEdit = (line: BudgetLine, at: BudgetEdit['at']) => {
    if (!editable) return;
    setTotalDraft(null);
    // The open category edits in its side panel, and the phone has no table cells, so there the pane edits instead.
    const where = phone || selectedId === line.categoryId ? 'pane' : at;
    setEdit({ categoryId: line.categoryId, at: where, draft: wholeText(line.budgetMinor) });
    if (where === 'pane' && selectedId !== line.categoryId) select(line.categoryId);
  };

  const writeBudgets = (inputs: BudgetInput[], text: string) => {
    const before: BudgetInput[] = inputs.map((input) => ({
      ...input,
      amountMinor: lines.find((line) => line.categoryId === input.categoryId)?.budgetMinor ?? null,
    }));
    const saved = commit(planCategoryBudgets(ledger.budgetRows, inputs, planContext(ledger.userId)), text, () =>
      applyPlan(planCategoryBudgets(budgetRowsNow(), before, planContext(ledger.userId))),
    );
    return saved !== null;
  };

  const save = () => {
    if (!edit) return;
    const amountMinor = parseBudgetDraft(edit.draft);
    const line = lines.find((item) => item.categoryId === edit.categoryId);
    if (amountMinor === undefined || !line) {
      showToast({ text: 'Type a whole amount, like 120', tone: 'error' });
      return;
    }
    if (amountMinor === line.budgetMinor) {
      setEdit(null);
      return;
    }
    const text =
      amountMinor === null
        ? `${line.name} budget cleared`
        : `${line.name} budget saved: ${formatMoney(amountMinor, currency, { whole: true })}`;
    if (writeBudgets([{ categoryId: line.categoryId, currency, amountMinor }], text)) setEdit(null);
  };

  const savedTotal = data.ledger.monthlyTotalMinor;
  const startTotal = () => {
    if (!editable) return;
    setEdit(null);
    setTotalDraft(wholeText(table.budgetMinor));
  };
  const saveTotal = () => {
    if (totalDraft === null) return;
    const totalMinor = parseBudgetDraft(totalDraft);
    if (totalMinor === undefined) {
      showToast({ text: 'Type a whole amount, like 1800', tone: 'error' });
      return;
    }
    setTotalDraft(null);
    if (totalMinor === table.budgetMinor || (totalMinor === null && savedTotal === null)) return;
    void saveMonthlyTotal(totalMinor).then((kept) => {
      if (!kept) return;
      showToast({
        text: totalMinor === null ? 'Monthly total cleared' : `Monthly total saved: ${formatMoney(totalMinor, currency, { whole: true })}`,
        tone: 'done',
        undo: () => void saveMonthlyTotal(savedTotal),
      });
    });
  };

  const lastMonth = shiftMonth(month, -1);
  const copyLastMonth = () => {
    const spent = new Map<string, MinorAmount>();
    for (const [categoryId, row] of history.byCategory) {
      if (categoryId && data.ledger.categories.some((category) => category.id === categoryId)) {
        spent.set(categoryId, row[row.length - 2] ?? (0 as MinorAmount));
      }
    }
    const inputs = budgetsFromSpending(spent, currency);
    if (!inputs.length) {
      showToast({ text: `Nothing was spent in ${monthName(lastMonth)}`, tone: 'error' });
      return;
    }
    setSetup(false);
    writeBudgets(inputs, `Budgets set from ${monthName(lastMonth)}'s spending`);
  };

  useScreenKeys((key) => {
    switch (key) {
      case 'j':
        move(1);
        return true;
      case 'k':
        move(-1);
        return true;
      case 'e': {
        if (!showTable) {
          setSetup(true);
          return true;
        }
        const line = selected ?? lines[0];
        if (line) startEdit(line, 'table');
        return true;
      }
      case 'Escape':
        if (totalDraft !== null) setTotalDraft(null);
        else if (edit) setEdit(null);
        else if (selectedId) close();
        else return false;
        return true;
      default:
        return false;
    }
  });

  const setMonth = (next: string) => {
    setEdit(null);
    setParams({ month: next === current ? null : next });
  };
  const monthNav = (
    <div className="month-nav">
      <button type="button" className="round-btn" aria-label={monthName(shiftMonth(month, -1))} onClick={() => setMonth(shiftMonth(month, -1))}>
        <Glyph name="chevron-left" />
      </button>
      <MonthField
        label="Month"
        className="chip press"
        value={month}
        first={data.firstMonth < month ? data.firstMonth : month}
        last={current}
        onChange={setMonth}
      />
      <button
        type="button"
        className="round-btn"
        aria-label={monthName(shiftMonth(month, 1))}
        disabled={month >= current}
        onClick={() => setMonth(shiftMonth(month, 1))}
      >
        <Glyph name="chevron-right" />
      </button>
    </div>
  );
  const viewSwitch = (
    <div className="seg-tabs" role="radiogroup" aria-label="Budget view">
      {(['month', 'calendar'] as const).map((value) => (
        <button key={value} type="button" role="radio" aria-checked={view === value} onClick={() => setParams({ view: value === 'month' ? null : value })}>
          {value === 'month' ? 'Month' : 'Calendar'}
        </button>
      ))}
    </div>
  );

  const paneEditing = Boolean(edit && selected && edit.categoryId === selected.categoryId && edit.at === 'pane');
  const payments = selected ? data.monthSpend(selected.categoryId) : [];
  const toReview = selected ? data.toReview.filter((proposal) => proposal.categoryId === selected.categoryId) : [];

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
      <PhoneField />
      <div className="ledger" data-screen="budget">
        <div className="ledger-main">
          <div className="phone-controls" data-only="phone" data-on-field>
            {viewSwitch}
            {monthNav}
          </div>
          <div className="budget-top">
            <RingCard data={data} currency={currency} onPick={pick} />
            {view === 'month' && money.isCurrent && <BillsCard data={data} ledger={ledger} />}
          </div>
          {view === 'calendar' ? (
            <CalendarCard data={data} ledger={ledger} />
          ) : (
            <>
              <BudgetRings lines={lines} currency={currency} selectedId={selectedId} onPick={pick} show={showTable} />
              {!showTable && (
                <section className="card budgets-empty-card" aria-label="Budgets" data-only="phone">
                  <NoBudgets data={data} currency={currency} onStart={() => setSetup(true)} />
                </section>
              )}
              <section className="card budgets-card" aria-label="Budgets" data-only="sidebar rail rail-one-column">
                <div className="card-head">
                  <h2 className="card-title">Budgets</h2>
                  {showTable && (
                    <>
                      {editable && (
                        <button type="button" className="btn btn-out press suggest-btn" onClick={() => {
                            if (pane !== 'chat') run({ kind: 'ask' });
                            startBudgetAsk(null, ledger);
                          }}>
                          <AskMoniMark size={20} id="suggest-open" />
                          Ask Moni to suggest
                        </button>
                      )}
                      {editable && (
                        <button type="button" className="btn btn-out press copy-btn" onClick={copyLastMonth}>
                          <Glyph name="content-copy" size={18} />
                          Copy last month&apos;s spending
                        </button>
                      )}
                    </>
                  )}
                </div>
                {showTable ? (
                  <BudgetGrid
                    data={data}
                    currency={currency}
                    selectedId={selectedId}
                    edit={edit}
                    editable={editable}
                    onPick={pick}
                    onEdit={(line) => startEdit(line, 'table')}
                    onDraft={(draft) => setEdit((current) => current && { ...current, draft })}
                    onSave={save}
                    onCancel={() => setEdit(null)}
                    total={{
                      draft: totalDraft,
                      onEdit: startTotal,
                      onDraft: setTotalDraft,
                      onSave: saveTotal,
                      onCancel: () => setTotalDraft(null),
                    }}
                  />
                ) : (
                  <NoBudgets data={data} currency={currency} onStart={() => setSetup(true)} />
                )}
              </section>
            </>
          )}
        </div>
        <SidePanel
          label="Category"
          name="category"
          item={selected?.categoryId}
          back="Budget"
          steps={{ noun: 'category', position: `${index + 1} of ${lines.length}`, onMove: move, first: index === 0, last: index === lines.length - 1 }}
          open={Boolean(selected)}
          onClose={close}
        >
          {selected && (
            <CategoryPane
              line={selected}
              month={month}
              months={history.months}
              currency={currency}
              isCurrent={money.isCurrent}
              payments={payments}
              detail={data.categoryDetail(selected.categoryId)}
              toReview={toReview}
              walletNames={data.walletNames}
              walletLook={data.walletLook}
              calendar={ledger.calendar}
              today={ledger.calendar.dayKey(ledger.now)}
              edit={edit}
              editing={paneEditing}
              onEdit={() => startEdit(selected, 'pane')}
              onDraft={(draft) => setEdit((current) => current && { ...current, draft })}
              onSave={save}
              onCancel={() => setEdit(null)}
              onClose={close}
            />
          )}
        </SidePanel>
      </div>
    </Page>
  );
}

function RingCard({ data, currency, onPick }: { data: BudgetData; currency: string; onPick: (categoryId: string) => void }) {
  const { money } = data;
  const left = money.left;
  const whole = (minor: number) => formatMoney(minor, currency, { whole: true });
  let headline: string;
  let sub: string | null = null;
  let perDay: string | null = null;
  /** The phone's one line under the ring (SX8-01): "RM443 left, RM24 a day", then what it is after. */
  let phoneSub: string | null = null;
  if (left) {
    const after = setAsideLabel(left, currency);
    const days = `${left.daysLeft} ${left.daysLeft === 1 ? 'day' : 'days'}`;
    if (left.leftMinor < 0) {
      headline = `${whole(-left.leftMinor)} over`;
      sub = after ? `${after.charAt(0).toUpperCase()}${after.slice(1)}` : null;
      phoneSub = sub;
    } else {
      headline = `${whole(left.leftMinor)} left`;
      sub = `for ${days}${after ? ` ${after}` : ''}`;
      perDay = `${whole(left.perDayMinor)} a day`;
      phoneSub = after ?? `for ${days}`;
    }
  } else if (money.budgetMinor !== null) {
    const under = money.budgetMinor - money.spentMinor;
    headline = under >= 0 ? `${whole(under)} under` : `${whole(-under)} over`;
    sub = `the ${whole(money.budgetMinor)} budget`;
    phoneSub = sub;
  } else {
    headline = formatMoney(money.spentMinor, currency);
    sub = 'spent';
    phoneSub = sub;
  }
  return (
    <section className="ring-card" aria-label={`Spent in ${monthName(money.month)}`} data-on-field>
      <PanelField />
      <SpendRing slices={data.slices} spentMinor={money.spentMinor} budgetMinor={money.budgetMinor} currency={currency} month={money.month} onPick={onPick} />
      <div className="ring-words" data-only="sidebar rail rail-one-column">
        <span className="caps">Spent in {monthName(money.month)}</span>
        <span className="num ring-headline" data-testid="budget-left">
          {headline}
        </span>
        {sub && <span className="ring-sub">{sub}</span>}
        {perDay && (
          <>
            <span className="ring-rule" aria-hidden="true" />
            <span className="num ring-perday">{perDay}</span>
            <span className="ring-sub">safe to spend a day</span>
          </>
        )}
      </div>
      <p className="ring-phone-words" data-only="phone">
        <b className="num">{perDay ? `${headline}, ${perDay}` : headline}</b>
        {phoneSub && <span>{phoneSub}</span>}
      </p>
    </section>
  );
}

function dueLabel(dueDate: string, today: string): { text: string; tone: 'late' | 'soon' | 'plain' } {
  const days = daysBetween(today, parseDayKey(dueDate) ?? today);
  if (days < 0) return { text: 'Overdue', tone: 'late' };
  if (days === 0) return { text: 'Today', tone: 'soon' };
  if (days === 1) return { text: 'Tomorrow', tone: 'soon' };
  return { text: `${days} days left`, tone: 'plain' };
}

function BillsCard({ data, ledger }: { data: BudgetData; ledger: Ledger }) {
  const bills = data.money.billsDue;
  const today = ledger.calendar.dayKey(ledger.now);
  const total = bills.reduce((sum, bill) => sum + Number(bill.amountMinor), 0);
  const end = lastDayOf(data.month);
  return (
    <section className="card bills-card" aria-label="Bills">
      <div className="card-head">
        <h2 className="card-title">Bills</h2>
        {bills.length > 0 && (
          <span className="num meta" data-testid="bills-total">
            {formatMoney(total, ledger.currency)} due by {dayOfMonth(end)} {monthShort(data.month)}
          </span>
        )}
      </div>
      {bills.length === 0 ? (
        <p className="meta bills-none">No bills left to pay this month.</p>
      ) : (
        <ul className="bills-list">
          {bills.map((bill) => {
            const look = data.billLook(bill.seriesKey);
            const due = dueLabel(bill.dueDate, today);
            return (
              <li key={bill.seriesKey} className="bill-row" data-bill={bill.seriesKey}>
                <Bubble icon={look.icon ?? 'repeat'} color={look.color} size={30} glyph={16} />
                <b>{bill.name}</b>
                <span className="bill-meta">
                  <span data-tone={due.tone}>{due.text}</span>
                  {look.wallet ? `, ${look.wallet}` : ''}
                </span>
                <span className="num bill-amount">{formatMoney(bill.amountMinor, bill.currency)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const GRID_LABEL = ['Category', 'Spent', 'Budget', 'Left', '', 'A day', 'Last month', '3-month avg', ''];
const GRID_COLUMN = ['name', 'spent', 'budget', 'left', 'bar', 'day', 'last', 'avg', 'more'];

function BudgetGrid({
  data,
  currency,
  selectedId,
  edit,
  editable,
  onPick,
  onEdit,
  onDraft,
  onSave,
  onCancel,
  total,
}: {
  data: BudgetData;
  currency: string;
  selectedId: string | null;
  edit: BudgetEdit | null;
  editable: boolean;
  onPick: (categoryId: string) => void;
  onEdit: (line: BudgetLine) => void;
  onDraft: (draft: string) => void;
  onSave: () => void;
  onCancel: () => void;
  /** The monthly total, edited in the Total row's Budget cell. */
  total: { draft: string | null; onEdit: () => void; onDraft: (draft: string) => void; onSave: () => void; onCancel: () => void };
}) {
  const { table } = data;
  const money = (minor: number) => formatMoney(minor, currency);
  const row = (line: BudgetLine) => {
    const editing = edit?.categoryId === line.categoryId && edit.at === 'table';
    return (
      <div
        key={line.categoryId}
        className="grid-row budget-row"
        role="row"
        tabIndex={-1}
        data-category={line.categoryId}
        data-budgeted={line.budgetMinor !== null}
        aria-selected={selectedId === line.categoryId}
        onClick={() => onPick(line.categoryId)}
      >
        <span role="rowheader" className="row-name">
          <Bubble icon={line.icon} color={line.color} size={28} glyph={15} />
          <b>{line.name}</b>
        </span>
        <span role="gridcell" className="num" data-col="spent">
          {money(line.spentMinor)}
        </span>
        <span role="gridcell" className="budget-cell" data-col="budget">
          {editing && edit ? (
            <BudgetEditor name={`${line.name} budget`} draft={edit.draft} at={edit.at} onDraft={onDraft} onSave={onSave} onCancel={onCancel} />
          ) : line.budgetMinor !== null ? (
            <button
              type="button"
              className="bcell num"
              disabled={!editable}
              onClick={(event) => {
                event.stopPropagation();
                onEdit(line);
              }}
              aria-label={`${line.name} budget, ${formatMoney(line.budgetMinor, currency, { whole: true })}, edit`}
            >
              {formatMoney(line.budgetMinor, currency, { whole: true })}
            </button>
          ) : editable ? (
            <button
              type="button"
              className="set-btn"
              onClick={(event) => {
                event.stopPropagation();
                onEdit(line);
              }}
              aria-label={`Set a budget for ${line.name}`}
            >
              <Glyph name="plus" size={16} />
              Set
            </button>
          ) : null}
        </span>
        <span role="gridcell" className={`num left-cell tone-${line.note.tone}`} data-col="left">
          {line.budgetMinor !== null ? line.note.label : ''}
        </span>
        <span role="gridcell" className="bar-cell" data-col="bar">
          {line.budgetMinor !== null && (
            <span className="meter" data-tone={line.note.tone === 'over' ? 'over' : undefined}>
              <span style={{ width: `${Math.round((line.note.ratio ?? 0) * 100)}%` }} />
            </span>
          )}
        </span>
        <span role="gridcell" className="num past-cell" data-col="day">
          {money(line.perDayMinor)}
        </span>
        <span role="gridcell" className="num past-cell" data-col="last">
          {money(line.lastMonthMinor)}
        </span>
        <span role="gridcell" className="num past-cell" data-col="avg">
          {line.averageMinor === null ? '' : money(line.averageMinor)}
        </span>
        <button
          type="button"
          className="row-more"
          aria-label={`${line.name}, open`}
          onClick={(event) => {
            event.stopPropagation();
            onPick(line.categoryId);
          }}
        >
          <Glyph name="dots-horizontal" />
        </button>
      </div>
    );
  };
  return (
    <div className="budget-grid" role="grid" aria-label={`Budgets by category, ${monthName(data.month)}`}>
      <div className="grid-head budget-row" role="row">
        {GRID_LABEL.map((label, index) => (
          <span key={index} role="columnheader" className="caps" data-col={GRID_COLUMN[index]}>
            {label}
          </span>
        ))}
      </div>
      {table.budgeted.map(row)}
      {table.unbudgeted.length > 0 && (
        <div role="row" className="grid-section">
          <span className="caps">No budget yet</span>
        </div>
      )}
      {table.unbudgeted.map(row)}
      <div className="grid-total budget-row" role="row" data-testid="budget-total">
        <span className="row-text">
          <b>Total</b>
          <span className="num">{formatMoney(table.inCategoriesMinor, currency, { whole: true })} of it in categories</span>
        </span>
        <span className="num" data-col="spent">
          {money(table.spentMinor)}
        </span>
        <span className="budget-cell" data-col="budget">
          {total.draft !== null ? (
            <BudgetEditor name="Monthly total" draft={total.draft} at="table" onDraft={total.onDraft} onSave={total.onSave} onCancel={total.onCancel} />
          ) : editable ? (
            <button
              type="button"
              className="bcell num"
              data-testid="budget-monthly-total"
              onClick={total.onEdit}
              aria-label={`Monthly total, ${table.budgetMinor === null ? 'not set' : formatMoney(table.budgetMinor, currency, { whole: true })}, edit`}
            >
              {table.budgetMinor === null ? 'Set' : formatMoney(table.budgetMinor, currency, { whole: true })}
            </button>
          ) : (
            <span className="num">{table.budgetMinor === null ? '' : formatMoney(table.budgetMinor, currency, { whole: true })}</span>
          )}
        </span>
        <span data-col="left" />
        <span data-col="bar" />
        <span className="num past-cell" data-col="day">
          {money(table.perDayMinor)}
        </span>
        <span className="num past-cell" data-col="last">
          {money(table.lastMonthMinor)}
        </span>
        <span className="num past-cell" data-col="avg">
          {table.averageMinor === null ? '' : money(table.averageMinor)}
        </span>
        <span />
      </div>
    </div>
  );
}

function NoBudgets({ data, currency, onStart }: { data: BudgetData; currency: string; onStart: () => void }) {
  const past = data.months.filter((item) => item.month < data.month).slice(0, 3);
  const line =
    past.length === 3
      ? `You spent about ${formatMoney(past.reduce((sum, item) => sum + item.spentMinor, 0) / 3, currency, { whole: true })} a month from ${monthName(past[2]!.month)} to ${monthName(past[0]!.month)}. Set budgets and Moni starts each category from there.`
      : 'Set budgets and Moni starts each category from what you spend.';
  return (
    <div className="budgets-empty empty">
      <Cat mood="thinking" size={72} id="budget-empty" />
      <h3 className="empty-title">No budgets yet</h3>
      <p className="empty-line">{line}</p>
      <button type="button" className="btn btn-ink press" onClick={onStart}>
        <Glyph name="plus" />
        Set budgets
        <span className="kbd kbd-on-ink" data-only="sidebar rail rail-one-column">
          E
        </span>
      </button>
    </div>
  );
}

/** The phone layout's budget rings (the mobile Budget tab): one ring per category, a tap opens its page. */
function BudgetRings({
  lines,
  currency,
  selectedId,
  onPick,
  show,
}: {
  lines: readonly BudgetLine[];
  currency: string;
  selectedId: string | null;
  onPick: (categoryId: string) => void;
  show: boolean;
}) {
  if (!lines.length) return null;
  return (
    <section className="rings" aria-label="Budgets" data-only="phone">
      <h2 className="card-title">{show ? 'Budgets' : 'By category'}</h2>
      <div className="rings-grid">
        {lines.map((line) => {
          const ratio = line.note.ratio ?? 0;
          const r = 26;
          const length = 2 * Math.PI * r;
          return (
            <button key={line.categoryId} type="button" className="ring-tile press" aria-pressed={selectedId === line.categoryId} onClick={() => onPick(line.categoryId)}>
              <span className="ring-tile-art">
                <svg width={64} height={64} viewBox="0 0 64 64" aria-hidden="true">
                  <circle cx={32} cy={32} r={r} fill="none" stroke="var(--color-sand)" strokeWidth={7} />
                  {line.budgetMinor !== null && ratio > 0 && (
                    <circle
                      cx={32}
                      cy={32}
                      r={r}
                      fill="none"
                      stroke={line.note.tone === 'over' ? 'var(--color-coral)' : (line.color ?? 'var(--color-ink-2)')}
                      strokeWidth={7}
                      strokeLinecap="round"
                      strokeDasharray={`${length * ratio} ${length}`}
                      transform="rotate(-90 32 32)"
                    />
                  )}
                </svg>
                <span className="ring-tile-glyph">
                  <Bubble icon={line.icon} color={line.color} size={34} glyph={19} />
                </span>
              </span>
              <b>{line.name}</b>
              <span className={`num tone-${line.note.tone}`}>{line.budgetMinor !== null ? line.note.label : formatMoney(line.spentMinor, currency)}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAY_ROWS = 3;

/** The Calendar view (`SX7-111`): the category-fill grid, then the picked day's payments. */
function CalendarCard({ data, ledger }: { data: BudgetData; ledger: Ledger }) {
  const { money } = data;
  const { currency, calendar } = ledger;
  const categoriesById = ledger.projection.categoriesById;
  const today = money.isCurrent ? money.throughDay : null;
  const [picked, setPicked] = useState<{ month: string; date: number } | null>(null);
  const selected = picked?.month === data.month ? picked.date : money.throughDay;
  const spend = monthSpend(data.ledger.transactions, data.month, currency, calendar);
  const pace = calendarPace({
    evenPaceMinor: money.evenPaceMinor,
    transactions: data.ledger.transactions,
    currency,
    through: addDays(firstDayOf(data.month), money.throughDay - 1),
    calendar,
  });
  const tiles = budgetCalendar({
    month: data.month,
    throughDay: money.throughDay,
    spend,
    categoriesById,
    paceMinor: pace,
    bills: money.billsDue,
    calendar,
  });
  const tile = tiles.find((item) => item.kind !== 'outside' && item.date === selected) as Exclude<CalendarTile, { kind: 'outside' }>;
  const rows = spend
    .filter((transaction) => calendar.dayKey(transaction.transactionDate) === tile.day)
    .sort((a, b) => Number(b.amountMinor) - Number(a.amountMinor));
  const due = tile.kind === 'ahead' ? tile.bill : null;
  const title = `${weekdayShort(tile.day)} ${tile.date} ${monthShort(data.month)}`;
  const total = due ? due.bill.amountMinor : tile.kind === 'counted' ? tile.spentMinor : 0;
  const lookup = { categoriesById, walletNames: data.walletNames };
  return (
    <div className="budget-cal-view">
      <section className="card budget-cal-card" aria-label={`${monthName(data.month)} calendar`}>
        <div className="budget-cal-head">
          <span className="caps">{monthName(data.month)}</span>
          <span className="num budget-cal-total">{formatMoney(money.spentMinor, currency)}</span>
        </div>
        <div className="budget-cal-grid" role="grid">
          {WEEK.map((day, index) => (
            <span key={index} className="budget-cal-dow" role="columnheader">
              {day}
            </span>
          ))}
          {tiles.map((item) =>
            item.kind === 'outside' ? (
              <span key={item.day} className="budget-cal-day" data-kind="outside" aria-hidden="true">
                <span className="num budget-cal-date">{item.date}</span>
              </span>
            ) : (
              <CalendarDay
                key={item.day}
                tile={item}
                today={today === item.date}
                selected={selected === item.date}
                currency={currency}
                onPick={() => setPicked({ month: data.month, date: item.date })}
              />
            ),
          )}
        </div>
      </section>
      <section className="budget-cal-picked" aria-live="polite" aria-label={title}>
        <div className="budget-cal-picked-head">
          <h2>{title}</h2>
          <span className="num">{formatMoney(total, currency)}</span>
        </div>
        <p className="num budget-cal-picked-line">{calendarDayLine(tile, rows.length, pace, currency)}</p>
        {rows.length > 0 ? (
          <div className="card budget-cal-rows">
            {rows.slice(0, DAY_ROWS).map((transaction) => {
              const row = transactionRow(transaction, lookup);
              return <TxnRow key={row.id} row={row} href={`/activity/${row.id}`} meta={`${row.category ?? 'No category'}, ${row.wallet}`} />;
            })}
            {rows.length > DAY_ROWS && (
              <Link href={`/activity?from=${tile.day}&to=${tile.day}&type=expense`} className="see-all press budget-cal-all">
                All {rows.length} on {title}
                <Glyph name="chevron-right" size={18} />
              </Link>
            )}
          </div>
        ) : (
          due && (
            <div className="card budget-cal-rows">
              <div className="txn-row">
                <Bubble icon={due.icon} color={due.color} />
                <span className="row-text">
                  <span className="row-title">{due.bill.name}</span>
                  {due.bill.walletId && data.walletNames[due.bill.walletId] && (
                    <span className="row-meta">
                      <span className="row-meta-text">{data.walletNames[due.bill.walletId]}</span>
                    </span>
                  )}
                </span>
                <span className="num txn-amount">{formatMoney(due.bill.amountMinor, due.bill.currency)}</span>
              </div>
            </div>
          )
        )}
      </section>
    </div>
  );
}

function CalendarDay({
  tile,
  today,
  selected,
  currency,
  onPick,
}: {
  tile: Exclude<CalendarTile, { kind: 'outside' }>;
  today: boolean;
  selected: boolean;
  currency: string;
  onPick: () => void;
}) {
  const spent = tile.kind === 'counted' ? tile.spentMinor : 0;
  const due = tile.bill?.bill;
  const label = [
    `${weekdayShort(tile.day)} ${tile.date}`,
    spent > 0 ? `spent ${formatMoney(spent, currency)}` : null,
    tile.kind === 'counted' && spent > 0 && tile.overPace ? 'over pace' : null,
    due ? `${due.name} ${formatMoney(due.amountMinor, due.currency)} is due` : null,
    today ? 'today' : null,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <button
      type="button"
      role="gridcell"
      className="budget-cal-day press"
      data-kind={tile.kind}
      data-today={today || undefined}
      aria-selected={selected}
      aria-label={label}
      onClick={onPick}
    >
      {tile.kind === 'counted' && (
        <span className="budget-cal-fill" aria-hidden="true">
          {tile.bands.map((band) => (
            <span key={band.categoryId ?? 'none'} style={{ height: `${band.height * 100}%`, background: band.color ? legacyColor(band.color) : undefined }} />
          ))}
        </span>
      )}
      {tile.kind === 'counted' && tile.overflow && (
        <svg className="budget-cal-break" viewBox="0 0 16 9" aria-hidden="true">
          <path d="M1 7l7-5M6 7l7-5" />
        </svg>
      )}
      <span className="num budget-cal-date">{tile.date}</span>
      <span className="budget-cal-foot" aria-hidden="true">
        {tile.kind === 'counted' && spent > 0 ? (
          <span className="num budget-cal-pill" data-over={tile.overPace || undefined}>
            {compactAmount(spent)}
          </span>
        ) : tile.bill ? (
          <Bubble icon={tile.bill.icon} color={tile.bill.color} size={18} glyph={11} />
        ) : (
          tile.kind === 'counted' && (
            <span className="budget-cal-check">
              <Glyph name="check" size={12} />
            </span>
          )
        )}
      </span>
    </button>
  );
}
