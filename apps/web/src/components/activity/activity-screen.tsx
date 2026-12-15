'use client';

import {
  byCategoryRank,
  countsAsIncome,
  countsAsSpending,
  dayHeading,
  dayLabel,
  firstDayOf,
  formatMoney,
  pageOf,
  paymentBill,
  planTransactionEdit,
  planTransactionsDelete,
  planTransactionsEdit,
  rowBill,
  type FinanceTransaction,
  groupActivityDays,
  sumInCurrency,
} from '@repo/core';
import Link from 'next/link';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui-sdk/react/tooltip';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type ReactElement, type ReactNode } from 'react';
import { Cat } from '@/components/brand';
import { NewCategoryDialog } from '@/components/categories/new-category';
import { Floating } from '@/components/controls/floating';
import { Icon } from '@/components/icon';
import { Bubble, Glyph } from '@/components/ledger/glyph';
import { Page } from '@/components/shell/page';
import { LoadError } from '@/components/states/load-error';
import { Block } from '@/components/states/skeleton';
import { Grow } from '@/components/states/grow';
import { useShellApi } from '@/components/shell/shell-context';
import { setShell, useShell } from '@/components/shell/shell-store';
import { useDraftMarks } from '@/components/chat/draft-marks';
import { openSplit, SplitChoice, SplitView } from '@/components/split';
import { activityItems, type ActivityEntry } from '@/lib/activity-items';
import {
  BUILT_IN_VIEWS,
  NO_FILTERS,
  activityCsv,
  activityQueryString,
  checkReason,
  filtersOf,
  nextSort,
  noMatchLine,
  PAGE_SIZE,
  parseActivityQuery,
  parseSavedViews,
  selectActivity,
  viewQuery,
  type ActivityFilters,
  type ActivityQuery,
  type ActivityView,
  type SavedView,
  type SortKey,
} from '@/lib/activity-query';
import { splitByChat } from '@/lib/chat-agent';
import { useViewPref } from '@/lib/view-prefs';
import { categoryChoices, suggestedCategories } from '@/lib/category-pick';
import { commit, planContext } from '@/lib/ledger/commit';
import { loadState } from '@/lib/ledger/load-state';
import { SOURCE_ICONS, SOURCE_LABELS, rowAmount } from '@/lib/ledger/format';
import { useLedger } from '@/lib/ledger/use-ledger';
import { splittable } from '@/lib/split';
import { reviewHref } from '@/lib/review-view';
import { useScreenKeys } from '@/lib/screen-keys';
import { ResizeHandle } from '@/components/ledger/resize-handle';
import { SidePanel } from '@/components/ledger/side-panel';
import { useStepBack } from '@/components/ledger/use-query-param';
import { FromTo } from '@/components/ledger/from-to';
import { COLUMN_SPANS, parseColumnWidths, type ColumnWidths, type ResizableColumn } from '@/lib/sizes';
import { BillForm } from './bill-form';
import { useDiscardGuard } from '@/components/use-discard-guard';
import { ConfirmDelete } from './confirm-delete';
import { DetailPane, DetailPaneLoading } from './detail-pane';
import { DatesChip, FilterBar } from './filters';
import './activity.css';

const VIEWS_KEY = 'moni-activity-views';
const COLUMNS_KEY = 'moni-activity-columns';
const COLUMNS: { key: SortKey; label: string }[] = [
  { key: 'date', label: 'Date' },
  { key: 'merchant', label: 'Merchant' },
  { key: 'category', label: 'Category' },
  { key: 'wallet', label: 'Wallet' },
  { key: 'source', label: 'Source' },
  { key: 'amount', label: 'Amount' },
];
/** Merchant, category and amount widths for W2-States' block rows, so they read as rows and not as a striped bar. */
const BLOCK_ROWS = [
  [96, 70, 64],
  [130, 84, 70],
  [78, 60, 58],
  [112, 92, 66],
  [90, 76, 60],
  [140, 70, 72],
  [84, 88, 62],
] as const;
const blockRow = (index: number) => BLOCK_ROWS[index % BLOCK_ROWS.length]!;
const PHONE_KINDS = [
  { kind: 'all', label: 'All' },
  { kind: 'expense', label: 'Expenses' },
  { kind: 'income', label: 'Income' },
  { kind: 'transfer', label: 'Transfers' },
] as const;

type Shown = ActivityEntry;
/** A row's menu: at the click for a right-click, under the ⋯ for a key press. */
type Menu = { id: string; anchor: { readonly current: HTMLElement }; point?: { x: number; y: number } };
type CellEdit = { id: string; text: string };

function readViews(): SavedView[] {
  try {
    return parseSavedViews(window.localStorage.getItem(VIEWS_KEY));
  } catch {
    return [];
  }
}

function readColumns(): ColumnWidths {
  try {
    return parseColumnWidths(window.localStorage.getItem(COLUMNS_KEY));
  } catch {
    return {};
  }
}

function writeColumns(widths: ColumnWidths) {
  try {
    window.localStorage.setItem(COLUMNS_KEY, JSON.stringify(widths));
  } catch {
    // Without storage the widths last until the tab closes.
  }
}

/** The table's dragged column widths as the CSS its grid reads; an untouched column keeps the board's. */
function columnStyle(widths: ColumnWidths): CSSProperties {
  return Object.fromEntries(Object.entries(widths).map(([key, width]) => [`--col-${key}`, `${width}px`])) as CSSProperties;
}

function writeViews(views: SavedView[]) {
  try {
    window.localStorage.setItem(VIEWS_KEY, JSON.stringify(views));
  } catch {
    // Without storage a saved view lasts until the tab closes.
  }
}

/**
 * W2-Activity: the running chart, saved views, filters, the table (or the grouped list) with sortable
 * columns, ticks and the Ink bulk bar, a category edited in its cell, menus on right-click and ⋯, 25 rows
 * a page and the transaction in the side panel. The view lives in the URL; the open row is the path (/activity/<id>).
 */
export function ActivityScreen() {
  const ledger = useLedger();
  const { pane, run } = useShellApi();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { id: openId } = useParams<{ id?: string }>();
  const [show, saveShow] = useViewPref('activity_show');
  const [sorted, saveSort] = useViewPref('activity_sort');
  const view: ActivityView = { show, sort: sorted.key, dir: sorted.dir };
  const query = useMemo(
    () => parseActivityQuery(new URLSearchParams(params.toString()), { show, sort: sorted.key, dir: sorted.dir }),
    [params, show, sorted.key, sorted.dir],
  );
  const items = useMemo(() => activityItems(ledger), [ledger]);
  const [views, setViews] = useState<SavedView[]>([]);
  const { ticked: tickedIds, split: splitAsk } = useShell();
  const drafted = useDraftMarks();
  const selected: ReadonlySet<string> = useMemo(() => new Set(tickedIds), [tickedIds]);
  const setSelected = (next: ReadonlySet<string> | ((current: ReadonlySet<string>) => ReadonlySet<string>)) =>
    setShell((shell) => ({ ticked: [...(typeof next === 'function' ? next(new Set(shell.ticked)) : next)] }));
  const [menu, setMenu] = useState<Menu | null>(null);
  const [cell, setCell] = useState<CellEdit | null>(null);
  const [bulkOpen, setBulkOpen] = useState<'category' | 'wallet' | 'split' | null>(null);
  const [creating, setCreating] = useState<{ item: Shown; name: string } | null>(null);
  const [naming, setNaming] = useState<string | null>(null);
  const [columns, setColumns] = useState<ColumnWidths>({});
  const listCard = useRef<HTMLElement>(null);
  const saveViewButton = useRef<HTMLButtonElement>(null);
  const cellField = useRef<HTMLLabelElement>(null);
  const bulkCategory = useRef<HTMLButtonElement>(null);
  const bulkWallet = useRef<HTMLButtonElement>(null);
  const bulkSplit = useRef<HTMLButtonElement>(null);
  useEffect(() => setViews(readViews()), []);
  useEffect(() => setColumns(readColumns()), []);
  const resizeColumn = (key: ResizableColumn, width: number | null) =>
    setColumns((current) => {
      const next = { ...current };
      if (width === null) delete next[key];
      else next[key] = width;
      writeColumns(next);
      return next;
    });
  useEffect(() => () => setShell({ ticked: [] }), []);

  const today = ledger.calendar.dayKey(ledger.now);
  const range = { from: firstDayOf(ledger.calendar.monthKey(ledger.now)), to: today };
  const savedView = views.find((view) => view.id === query.saved);
  const base: ActivityFilters = savedView?.filters ?? NO_FILTERS;
  const all = useMemo(() => selectActivity(items, query, range) as Shown[], [items, query, range.from, range.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const page = pageOf(all, query.page, PAGE_SIZE);
  const open = openId ? ledger.projection.transactionsById[openId] : undefined;
  const openIndex = all.findIndex((item) => item.id === openId);
  const openLoading = !ledger.loaded && Boolean(openId);

  const go = (next: Partial<ActivityQuery>, path = pathname, kept = view) => {
    router.replace(`${path}${activityQueryString({ ...query, ...next }, new URLSearchParams(params.toString()), kept)}`, { scroll: false });
  };
  const pickShow = (next: ActivityView['show']) => {
    saveShow(next);
    go({ show: next }, pathname, { ...view, show: next });
  };
  const pickSort = (key: SortKey) => {
    const next = nextSort(query, key);
    saveSort({ key: next.sort, dir: next.dir });
    go({ ...next, page: 1 }, pathname, { ...view, ...next });
  };
  const openRow = (id: string | null) => {
    setMenu(null);
    setShell({ split: null });
    const path = id ? `/activity/${id}` : '/activity';
    if (path !== pathname) router[id && !openId ? 'push' : 'replace'](`${path}${activityQueryString(query, new URLSearchParams(params.toString()), view)}`, { scroll: false });
  };
  const close = useStepBack(Boolean(openId), () => openRow(null));
  // Split it yourself (#209, #211) is a step inside the first bill's panel, opened by `openSplit` from here, the bulk bar or Moni chat.
  const splitting = Boolean(open) && splitAsk !== null && splitAsk.billIds[0] === open?.id;
  const endSplit = () => setShell({ split: null });
  // Make it a bill (#153) is a step inside the open transaction's panel; moving to another row leaves it.
  const [billFor, setBillFor] = useState<string | null>(null);
  useEffect(() => {
    if (billFor && billFor !== openId) setBillFor(null);
  }, [openId]); // eslint-disable-line react-hooks/exhaustive-deps
  const makingBill = Boolean(open) && billFor === open?.id && !splitting;
  // The open bill form or in-place value reports unsaved typing; every way off it asks first (#264).
  const [panelChanged, setPanelChanged] = useState(false);
  const leave = useDiscardGuard(panelChanged, () => (endSplit(), close()));
  const billOf = (transaction: FinanceTransaction) =>
    paymentBill(
      transaction,
      ledger.transactions,
      ledger.moneyRows.overrides,
      ledger.now,
      ledger.calendar,
      (transaction.categoryId && ledger.projection.categoriesById[transaction.categoryId]?.name) || null,
    );
  const makeBill = (id: string) => {
    openRow(id);
    setBillFor(id);
  };
  const move = (step: 1 | -1) => {
    endSplit();
    const index = openIndex === -1 ? (step === 1 ? 0 : all.length - 1) : openIndex + step;
    const next = all[Math.max(0, Math.min(all.length - 1, index))];
    if (!next) return;
    const nextPage = Math.floor(all.indexOf(next) / 25) + 1;
    router[openId ? 'replace' : 'push'](`/activity/${next.id}${activityQueryString({ ...query, page: nextPage }, new URLSearchParams(params.toString()), view)}`, { scroll: false });
    requestAnimationFrame(() => document.querySelector(`[data-row-id="${next.id}"]`)?.scrollIntoView({ block: 'nearest' }));
  };
  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const pickView = (saved: string) => {
    setSelected(new Set());
    go(viewQuery(saved, query, views));
  };
  const setFilters = (next: Partial<ActivityFilters>) => go({ ...next, page: 1 });
  // W2-Parts: a delete asks first, with what it takes off the month; Undo still comes in the toast.
  const [confirming, setConfirming] = useState<{ ids: readonly string[]; label: string } | null>(null);
  const removeRows = (ids: readonly string[], label: string) => setConfirming({ ids, label });
  const confirmRemove = () => {
    if (!confirming) return;
    const { ids, label } = confirming;
    setConfirming(null);
    if (commit(planTransactionsDelete(ids, ledger.projection, planContext(ledger.userId)), label) === null) return;
    setSelected(new Set());
    if (openId && ids.includes(openId)) close();
  };
  const editRows = (ids: readonly string[], data: { categoryId?: string; walletId?: string }, label: string) => {
    setBulkOpen(null);
    commit(planTransactionsEdit(ids, data, ledger.projection, planContext(ledger.userId)), label);
  };
  const saveCell = (item: Shown, categoryId: string, name = ledger.projection.categoriesById[categoryId]?.name ?? 'category') => {
    setCell(null);
    commit(planTransactionEdit(item.id, { categoryId }, ledger.projection, planContext(ledger.userId)), `${item.title} moved to ${name}`);
  };
  const saveView = (name: string) => {
    const view: SavedView = { id: `v${Date.now().toString(36)}`, name: name.trim().slice(0, 40), filters: filtersOf(query) };
    const next = [...views, view];
    setViews(next);
    writeViews(next);
    setNaming(null);
    go({ saved: view.id, page: 1 });
  };

  useScreenKeys((key, event) => {
    const current = all[openIndex] ?? page.rows[0];
    // The split is a step inside the open row: the list's keys wait until Esc steps back to it.
    if (splitting && key !== 'Escape') return false;
    switch (key) {
      case 'Escape':
        if (menu || bulkOpen || cell || naming !== null) {
          setMenu(null);
          setBulkOpen(null);
          setCell(null);
          setNaming(null);
        } else if (selected.size) setSelected(new Set());
        else if (splitting) endSplit();
        else if (makingBill) leave.ask(() => setBillFor(null));
        else if (openId) leave.ask();
        else return false;
        return true;
      case 'j':
        leave.ask(() => move(1));
        return true;
      case 'k':
        leave.ask(() => move(-1));
        return true;
      case 'x':
        if (!current) return false;
        toggle(current.id);
        return true;
      case 'Enter':
        if (!current || openId || (event.target as HTMLElement).closest('button, a')) return false;
        openRow(current.id);
        return true;
      case 'c':
        if (!current || current.kind === 'transfer') return false;
        setCell({ id: current.id, text: '' });
        return true;
      case 'Delete':
        if (selected.size) removeRows([...selected], `${selected.size} deleted`);
        else if (open && current) removeRows([current.id], `${current.title} deleted`);
        else return false;
        return true;
      default:
        return false;
    }
  });

  const selectedRows = items.filter((item) => selected.has(item.id));
  const bulkSplitIds = splittable(
    selectedRows.filter((item) => item.currency === ledger.currency).map((item) => ledger.projection.transactionsById[item.id]).filter((transaction): transaction is FinanceTransaction => Boolean(transaction)),
    ledger.userId,
  );
  const bulkSplitMinor = bulkSplitIds.reduce((sum, id) => sum + (ledger.projection.transactionsById[id]?.amountMinor ?? 0), 0);
  const selectedOut = selectedRows.filter((item) => item.kind === 'expense' && item.currency === ledger.currency).reduce((sum, item) => sum + item.amountMinor, 0);
  const viewCount = (view: string) => selectActivity(items, viewQuery(view, query, views), range).length;
  // Counted as Budget and the chart count them: a balance fix or debt cash is listed but not spent or money in.
  const counted = (rule: (transaction: FinanceTransaction) => boolean) =>
    all.reduce((sum, item) => {
      const transaction = ledger.projection.transactionsById[item.id];
      return transaction && transaction.currency === ledger.currency && rule(transaction) ? sum + item.amountMinor : sum;
    }, 0);
  const spent = counted(countsAsSpending);
  const moneyIn = counted(countsAsIncome);
  const totals = [spent ? `Spent ${formatMoney(spent, ledger.currency)}` : '', moneyIn ? `Money in +${formatMoney(moneyIn, ledger.currency)}` : ''].filter(Boolean).join(', ');
  const pageIds = page.rows.map((item) => item.id);
  const ticked = pageIds.filter((id) => selected.has(id)).length;
  const categories = Object.values(ledger.projection.categoriesById)
    .filter((category) => category.isActive && !category.hidden && (category.userId === null || category.userId === ledger.userId) && category.type !== 'income')
    .sort(byCategoryRank);
  const leftFor = (categoryId: string) => {
    const spend = ledger.month.budgeted.find((each) => each.categoryId === categoryId);
    if (!spend || spend.budgetMinor === null) return null;
    const left = spend.budgetMinor - spend.spentMinor;
    return left >= 0 ? `${formatMoney(left, ledger.currency)} left` : `${formatMoney(-left, ledger.currency)} over`;
  };
  const listState = loadState(ledger, ['transactions'], items.length === 0);

  const rowMenu = (event: MouseEvent, item: Shown) => {
    event.preventDefault();
    event.stopPropagation();
    setCell(null);
    const fromPointer = event.clientX !== 0 || event.clientY !== 0;
    setMenu({ id: item.id, anchor: { current: event.currentTarget as HTMLElement }, point: fromPointer ? { x: event.clientX, y: event.clientY } : undefined });
  };
  const amountCell = (item: Shown) => {
    const amount = rowAmount(item.row);
    const bill = rowBill(item.row);
    return (
      <span className="num td-amount" data-tone={amount.tone}>
        {amount.text}
        {bill && <span className="meta amount-bill">{bill}</span>}
      </span>
    );
  };
  const checkbox = (item: Shown) => (
    <button
      type="button"
      role="checkbox"
      className="cbx"
      aria-checked={selected.has(item.id)}
      aria-label={`Select ${item.title}`}
      onClick={(event) => {
        event.stopPropagation();
        toggle(item.id);
      }}
    >
      {selected.has(item.id) && <Icon name="check" size={14} />}
    </button>
  );
  const categoryCell = (item: Shown): ReactNode => {
    const draftTo = drafted.get(item.id);
    const target = draftTo ? ledger.projection.categoriesById[draftTo] : undefined;
    if (target)
      return (
        <span className="draft-to" aria-label={`Moni's draft: ${item.category ?? 'No category'} to ${target.name}`}>
          <Bubble icon={item.row.icon} color={item.row.color} size={22} glyph={12} />
          <Glyph name="arrow-right" size={15} />
          <Bubble icon={target.icon} color={target.color} size={22} glyph={12} />
          <span className="cell-text" title={target.name}>
            {target.name}
          </span>
        </span>
      );
    if (item.kind === 'transfer')
      return (
        <span className="td-plain">
          <Bubble icon="swap-horizontal" color={null} size={22} glyph={12} />
          To {item.row.toWallet}
        </span>
      );
    if (item.debt && !item.categoryId)
      return (
        <span className="td-plain">
          <Bubble icon={item.row.icon} color={null} size={22} glyph={12} />
          Debt
        </span>
      );
    if (cell?.id === item.id) {
      const kind = item.kind === 'income' ? 'income' : 'expense';
      const typed = cell.text.trim().toLowerCase();
      const choices = categoryChoices(ledger, kind);
      const matches = choices.filter((category) => category.name.toLowerCase().includes(typed)).slice(0, 6);
      const suggested =
        typed || item.categoryId
          ? []
          : suggestedCategories(ledger, { type: item.kind, merchant: item.row.title, text: item.notes, sourceApp: null, categoryHint: null }).flatMap(
              (id) => choices.find((category) => category.id === id) ?? [],
            );
      const marked = new Set(suggested.map((category) => category.id));
      const listed = [...suggested, ...matches.filter((category) => !marked.has(category.id))];
      const first = listed[0];
      const option = (category: (typeof choices)[number]) => (
        <button type="button" role="option" aria-selected={first?.id === category.id} key={category.id} className="popover-row" onClick={() => saveCell(item, category.id)}>
          <Bubble icon={category.icon} color={category.color} size={26} glyph={14} />
          <span className="popover-row-text">{category.name}</span>
          <span className="popover-side num">{leftFor(category.id)}</span>
          {marked.has(category.id) && (
            <span className="popover-suggested" title="Suggested">
              <Icon name="suggested" size={16} />
              <span className="sr-only">Suggested</span>
            </span>
          )}
        </button>
      );
      const newCategory = () => {
        setCell(null);
        setCreating({ item, name: cell.text.trim() });
      };
      return (
        <span className="cell-edit-anchor" onClick={(event) => event.stopPropagation()}>
          <label ref={cellField} className="cell-edit">
            <Bubble icon={item.row.icon} color={item.row.color} size={22} glyph={12} />
            <span className="sr-only">Category for {item.title}</span>
            <input
              id="cell-edit-input"
              autoFocus
              placeholder="Type to search"
              aria-autocomplete="list"
              value={cell.text}
              onChange={(event) => setCell({ id: item.id, text: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && first) {
                  event.preventDefault();
                  saveCell(item, first.id);
                } else if (event.key === 'Enter') {
                  event.preventDefault();
                  newCategory();
                } else if (event.key === 'Tab') {
                  event.preventDefault();
                  if (matches[0] && typed) saveCell(item, matches[0].id);
                  const next = page.rows[page.rows.indexOf(item) + 1];
                  setCell(next && next.kind !== 'transfer' ? { id: next.id, text: '' } : null);
                } else if (event.key === 'Escape') {
                  event.stopPropagation();
                  setCell(null);
                }
              }}
            />
          </label>
          <Floating anchor={cellField} role="listbox" label="Categories" className="cell-pop" autoFocus={false} onClose={() => setCell(null)}>
            {listed.map((category) => option(category))}
            <button type="button" role="option" aria-selected={!first} className="popover-row" onClick={newCategory}>
              <Bubble icon="plus" color={null} dashed size={26} glyph={14} />
              <span className="popover-row-text">New category</span>
            </button>
            <div className="popover-foot">
              <span className="kbd">↵</span>Save<span className="kbd">Tab</span>Next cell<span className="kbd">Esc</span>Cancel
            </div>
          </Floating>
        </span>
      );
    }
    return (
      <button
        type="button"
        className="cell"
        aria-label={`Category ${item.category ?? 'none'}, double-click to edit`}
        onClick={(event) => event.stopPropagation()}
        onDoubleClick={(event) => {
          event.stopPropagation();
          setMenu(null);
          setCell({ id: item.id, text: '' });
        }}
      >
        <Bubble icon={item.row.icon} color={item.row.color} size={22} glyph={12} />
        <span className="cell-text" title={item.category ?? undefined}>
          {item.category ?? 'No category'}
        </span>
      </button>
    );
  };

  const menuItem = menu && items.find((item) => item.id === menu.id);
  const menuTransaction = menuItem ? ledger.projection.transactionsById[menuItem.id] : undefined;
  const menuBill = menuTransaction && menuTransaction.debtActivityId === null ? billOf(menuTransaction) : null;
  const days = useMemo(() => {
    const shown = new Map(page.rows.map((item) => [item.id, item]));
    const rows = page.rows.map((item) => ledger.projection.transactionsById[item.id]).filter((transaction): transaction is FinanceTransaction => Boolean(transaction));
    return groupActivityDays(rows, ledger.calendar, ledger.currency).map((day) => ({ ...day, rows: day.transactions.map((transaction) => shown.get(transaction.id)!) }));
  }, [page.rows, ledger.projection, ledger.calendar, ledger.currency]);

  const headRow = (
    <div role="row" className="tr th-row">
      <span role="columnheader">
        <button
          type="button"
          role="checkbox"
          className="cbx"
          aria-checked={ticked === 0 ? false : ticked === pageIds.length ? true : 'mixed'}
          aria-label="Select all on this page"
          onClick={() => setSelected(ticked === pageIds.length ? new Set() : new Set([...selected, ...pageIds]))}
        >
          {ticked > 0 && <Glyph name={ticked === pageIds.length ? 'check' : 'minus'} size={14} />}
        </button>
      </span>
      {COLUMNS.map(({ key: sortKey, label }) => (
        <span role="columnheader" key={sortKey} aria-sort={query.sort === sortKey ? (query.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
          <button type="button" className="th" data-right={sortKey === 'amount' || undefined} onClick={() => pickSort(sortKey)}>
            {label}
            <Glyph name={query.sort === sortKey && query.dir === 'asc' ? 'arrow-up' : 'arrow-down'} size={15} className={query.sort === sortKey ? 'sort-on' : 'sort-off'} />
          </button>
          {sortKey !== 'merchant' && (
            <ResizeHandle
              label={`Resize ${label}`}
              span={COLUMN_SPANS[sortKey]}
              value={columns[sortKey] ?? COLUMN_SPANS[sortKey].initial}
              grows="right"
              sizes="parent"
              onChange={(width) => resizeColumn(sortKey, width)}
              className="col-resize"
            />
          )}
        </span>
      ))}
      <span />
    </div>
  );

  return (
    <Page
      title="Activity"
      phone="tab-with-moni"
      commandText="Search activity or ask Moni"
      actions={
        <span className="toggle toggle-lg" role="radiogroup" aria-label="Show as" data-only="sidebar rail">
          <span className="toggle-pill" aria-hidden="true" data-at={query.show} />
          <button type="button" role="radio" aria-checked={query.show === 'list'} onClick={() => pickShow('list')}>
            <Glyph name="format-list-bulleted" size={18} />
            List
          </button>
          <button type="button" role="radio" aria-checked={query.show === 'table'} onClick={() => pickShow('table')}>
            <Glyph name="table-large" size={18} />
            Table
          </button>
        </span>
      }
    >
      <div className="activity" data-show={query.show} data-loaded={ledger.loaded || undefined}>
        <div className="phone-tools" data-only="phone">
          <Grow>
            {ledger.loaded && ledger.waiting.length > 0 && (
              <div className="to-review-row">
                <Link href={reviewHref()} className="to-review press">
                  <span className="to-review-n">{ledger.waiting.length}</span>
                  <span className="to-review-text">
                    To review
                    <span className="num">{formatMoney(sumInCurrency(ledger.waiting, ledger.currency), ledger.currency)}</span>
                  </span>
                  <Icon name="chevron-right" size={18} />
                </Link>
              </div>
            )}
          </Grow>
          <label className="phone-search">
            <Glyph name="magnify" size={20} />
            <span className="sr-only">Search merchant, note or amount</span>
            <input placeholder="Search merchant, note or amount" value={query.q} onChange={(event) => setFilters({ q: event.target.value })} />
          </label>
          <div className="phone-filters">
            <DatesChip ledger={ledger} filters={filtersOf(query)} base={base} range={range} onChange={setFilters} />
            <div className="phone-kinds" role="radiogroup" aria-label="Type">
              {PHONE_KINDS.map(({ kind, label }) => (
                <button type="button" role="radio" key={kind} aria-checked={query.kind === kind} className="kind-chip press" onClick={() => setFilters({ kind })}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div role="tablist" aria-label="Saved views" className="view-tabs" data-only="sidebar rail rail-one-column" data-block="view-tabs">
          {BUILT_IN_VIEWS.map((view) => (
            <button type="button" role="tab" key={view} aria-selected={query.saved === view} className="view-tab press" onClick={() => pickView(view)}>
              {view === 'all' ? 'All' : view === 'check' ? 'To check' : 'Auto-added'}
              {listState === 'loading' ? <Block w={24} h={24} /> : listState !== 'failed' && <span className="view-count num">{viewCount(view)}</span>}
            </button>
          ))}
          {views.map((view) => (
            <button type="button" role="tab" key={view.id} aria-selected={query.saved === view.id} className="view-tab press" onClick={() => pickView(view.id)}>
              <Glyph name="bookmark" size={16} />
              {view.name}
              {listState === 'loading' ? <Block w={24} h={24} /> : listState !== 'failed' && <span className="view-count num">{viewCount(view.id)}</span>}
            </button>
          ))}
          <span className="grow-space" />
          <button ref={saveViewButton} type="button" className="btn btn-out save-view press" aria-haspopup="dialog" aria-expanded={naming !== null} onClick={() => setNaming(naming === null ? '' : null)}>
              <Glyph name="bookmark-outline" size={18} />
              Save view
            </button>
          {naming !== null && (
            <Floating anchor={saveViewButton} role="dialog" label="Save view" align="end" className="save-pop" onClose={() => setNaming(null)}>
              <form
                className="save-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (naming.trim()) saveView(naming);
                }}
              >
                <label className="filter-search">
                  <span className="caps">Name this view</span>
                  <input autoFocus value={naming} maxLength={40} placeholder="Grab and fuel" onChange={(event) => setNaming(event.target.value)} />
                </label>
                <button type="submit" className="btn btn-ink press" disabled={!naming.trim()}>
                  Save view
                </button>
              </form>
            </Floating>
          )}
        </div>
        <div className="activity-body">
          <div data-only="sidebar rail rail-one-column">
            <FilterBar ledger={ledger} filters={filtersOf(query)} base={base} range={range} onChange={setFilters} />
          </div>
          <section ref={listCard} aria-label="Transactions" className="card activity-list-card">
            {listState === 'failed' ? (
              <LoadError what="your transactions" />
            ) : listState === 'loading' ? (
              <>
                <div role="grid" aria-label="Transactions" aria-busy="true" className="activity-table" data-only="sidebar rail" style={columnStyle(columns)}>
                  {headRow}
                  {Array.from({ length: PAGE_SIZE }, (_, index) => {
                    const [merchant, category, amount] = blockRow(index);
                    return (
                      <div role="row" key={index} className="tr" aria-hidden="true" data-block="tr">
                        <span>
                          <Block w={20} h={20} shape="box" style={{ borderRadius: 6 }} />
                        </span>
                        <span>
                          <Block w={62} h={11} />
                        </span>
                        <span>
                          <Block w={merchant} h={13} />
                        </span>
                        <span className="td-plain">
                          <Block shape="circle" h={22} />
                          <Block w={category} h={11} />
                        </span>
                        <span className="td-plain">
                          <Block shape="circle" h={22} />
                          <Block w={56} h={11} />
                        </span>
                        <span>
                          <Block w={72} h={11} />
                        </span>
                        <span className="td-end">
                          <Block w={amount} h={13} />
                        </span>
                        <span />
                      </div>
                    );
                  })}
                </div>
                <div aria-busy="true" aria-label="Transactions by day" className="activity-days" data-only="rail-one-column phone">
                  {Array.from({ length: 5 }, (_, group) => (
                    <div role="rowgroup" key={group} aria-hidden="true">
                      <div className="day-head" data-block="day-head">
                        <Block w={120} h={11} />
                        <Block w={64} h={11} />
                      </div>
                      {Array.from({ length: 5 }, (_, index) => {
                        const [merchant, category, amount] = blockRow(group * 5 + index);
                        return (
                          <div key={index} className="lrow" data-block="lrow">
                            <Block shape="circle" h={42} />
                            <span className="row-text row-text-loading">
                              <Block w={merchant} h={14} />
                              <Block w={category + 40} h={11} />
                            </span>
                            <Block w={amount} h={14} />
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
                <div className="activity-foot" data-block="activity-foot">
                  <Block w={96} h={13} />
                  <span className="foot-totals" />
                  <nav aria-label="Pages" className="pager">
                    <button type="button" className="pg" aria-label="Previous page" disabled>
                      <Icon name="chevron-left" size={20} />
                    </button>
                    <Block shape="circle" h={36} />
                    <button type="button" className="pg" aria-label="Next page" disabled>
                      <Icon name="chevron-right" size={20} />
                    </button>
                  </nav>
                </div>
              </>
            ) : listState === 'empty' ? (
              <div className="activity-empty">
                <Cat mood="neutral" size={72} id="activity-empty" />
                <h2 className="card-title">No spending yet</h2>
                <p className="meta">Add your first spend with N, or link an app on a wallet so Moni catches them for you.</p>
                <button type="button" className="btn btn-ink press" onClick={() => run({ kind: 'add' })}>
                  <Icon name="plus" size={20} />
                  Add a transaction
                  <span className="kbd kbd-on-ink" data-only="sidebar rail rail-one-column">
                    N
                  </span>
                </button>
              </div>
            ) : all.length === 0 && ledger.loaded ? (
              <div className="activity-empty">
                <Cat mood="thinking" size={72} id="activity-none" />
                <h2 className="card-title">Nothing matches these filters</h2>
                <p className="meta">
                  {noMatchLine(filtersOf(query), range, {
                    categories: Object.fromEntries(Object.values(ledger.projection.categoriesById).map((category) => [category.id, category.name])),
                    wallets: ledger.walletNames,
                  })}
                </p>
                <button type="button" className="btn btn-sand press" onClick={() => setFilters({ ...base })}>
                  <Glyph name="filter-remove-outline" size={18} />
                  Clear filters
                </button>
              </div>
            ) : (
              <>
                <div role="grid" aria-label="Transactions" aria-rowcount={page.total} className="activity-table" data-only="sidebar rail" style={columnStyle(columns)}>
                  {headRow}
                  {page.rows.map((item, index) => (
                    <div
                      role="row"
                      key={item.id}
                      data-row-id={item.id}
                      className="tr rise"
                      data-block="tr"
                      style={{ animationDelay: `${Math.min(index, 6) * 30}ms` }}
                      aria-selected={item.id === openId}
                      data-checked={selected.has(item.id) || undefined}
                      data-draft={drafted.has(item.id) || undefined}
                      data-menu={menu?.id === item.id || undefined}
                      data-edit={cell?.id === item.id || undefined}
                      onClick={() => leave.ask(() => openRow(item.id))}
                      onContextMenu={(event) => rowMenu(event, item)}
                    >
                      <span role="gridcell">{checkbox(item)}</span>
                      <span role="gridcell" className="td-meta num">
                        {ledger.mounted ? dayLabel(item.day, today) : ''}
                      </span>
                      <span role="gridcell" className="td-merchant">
                        <span className="td-title" title={item.title}>
                          {item.title}
                        </span>
                        {item.auto && <span className="auto-pill">Auto</span>}
                        {query.saved === 'check' && checkReason(item) && (
                          <span className="check-pill">
                            <Glyph name="map-marker-off-outline" size={13} />
                            {checkReason(item)}
                          </span>
                        )}
                      </span>
                      <span role="gridcell">{categoryCell(item)}</span>
                      <span role="gridcell" className="td-plain">
                        <Bubble mdi icon={ledger.projection.walletsById[item.walletId]?.icon} color={ledger.projection.walletsById[item.walletId]?.color} size={22} glyph={12} />
                        <span className="cell-text" title={item.wallet}>
                          {item.wallet}
                        </span>
                      </span>
                      <span role="gridcell" className="td-plain td-meta">
                        <Glyph name={SOURCE_ICONS[item.source]} size={16} />
                        {SOURCE_LABELS[item.source]}
                      </span>
                      <span role="gridcell">{amountCell(item)}</span>
                      <span role="gridcell">
                        <button type="button" className="more press" aria-label={`${item.title} menu`} aria-haspopup="menu" aria-expanded={menu?.id === item.id} onClick={(event) => (menu?.id === item.id ? (event.stopPropagation(), setMenu(null)) : rowMenu(event, item))}>
                          <Glyph name="dots-horizontal" size={20} />
                        </button>
                      </span>
                    </div>
                  ))}
                </div>
                <div role="grid" aria-label="Transactions by day" className="activity-days" data-only="rail-one-column phone">
                  {days.map((group) => (
                    <div role="rowgroup" key={group.key}>
                      <div className="day-head caps" data-block="day-head">
                        <span>{ledger.mounted ? dayHeading(group.key, today) : group.key}</span>
                        <span className="num">
                          {[group.spentMinor ? `−${formatMoney(group.spentMinor, ledger.currency)}` : '', group.inMinor ? `+${formatMoney(group.inMinor, ledger.currency)}` : ''].filter(Boolean).join(', ')}
                        </span>
                      </div>
                      {group.rows.map((item) => (
                        <div
                          role="row"
                          key={item.id}
                          data-row-id={item.id}
                          className="lrow"
                          data-block="lrow"
                          aria-selected={item.id === openId}
                          data-checked={selected.has(item.id) || undefined}
                          data-draft={drafted.has(item.id) || undefined}
                          onClick={() => leave.ask(() => openRow(item.id))}
                          onContextMenu={(event) => rowMenu(event, item)}
                        >
                          <span data-only="sidebar rail rail-one-column">{checkbox(item)}</span>
                          <Bubble icon={item.row.icon} color={item.row.color} size={42} glyph={20} />
                          <span className="row-text">
                            <span className="row-title">{item.title}</span>
                            <span className="row-meta">
                              {item.auto && <span className="auto-pill">Auto</span>}
                              {item.row.kind === 'transfer' ? (
                                <FromTo from={item.wallet} to={item.row.toWallet} />
                              ) : drafted.has(item.id) ? (
                                <FromTo from={item.category ?? 'No category'} to={ledger.projection.categoriesById[drafted.get(item.id)!]?.name ?? ''} />
                              ) : (
                                <span className="row-meta-text">{item.row.debt && !item.category ? item.wallet : `${item.category ?? 'No category'}, ${item.wallet}`}</span>
                              )}
                            </span>
                          </span>
                          {amountCell(item)}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
                <div className="activity-foot" data-block="activity-foot">
                  <span className="meta num">
                    {page.first}–{page.last} of {page.total}
                  </span>
                  <span className="num foot-totals">{totals}</span>
                  <nav aria-label="Pages" className="pager">
                    <button type="button" className="pg press" aria-label="Previous page" disabled={page.page === 1} onClick={() => go({ page: page.page - 1 })}>
                      <Icon name="chevron-left" size={20} />
                    </button>
                    {Array.from({ length: page.pageCount }, (_, index) => index + 1).map((number) => (
                      <button type="button" key={number} className="pg num press" aria-current={number === page.page ? 'page' : undefined} onClick={() => go({ page: number })}>
                        {number}
                      </button>
                    ))}
                    <button type="button" className="pg press" aria-label="Next page" disabled={page.page === page.pageCount} onClick={() => go({ page: page.page + 1 })}>
                      <Icon name="chevron-right" size={20} />
                    </button>
                  </nav>
                </div>
              </>
            )}
            {menu && menuItem && (
              <Floating anchor={menu.anchor} point={menu.point} boundary={listCard} role="menu" label={menuItem.title} className="row-menu" onClose={() => setMenu(null)}>
                {menuItem.kind !== 'transfer' && (
                  <button type="button" role="menuitem" className="popover-row" onClick={() => (setMenu(null), setCell({ id: menuItem.id, text: '' }))}>
                    <Glyph name="tag-outline" size={18} />
                    Edit category
                    <span className="kbd menu-key">C</span>
                  </button>
                )}
                <button type="button" role="menuitem" className="popover-row" onClick={() => (setSelected(new Set([menuItem.id])), setMenu(null), setBulkOpen('wallet'))}>
                  <Glyph name="wallet-outline" size={18} />
                  Change wallet
                </button>
                {menuBill?.kind === 'offer' && (
                  <button type="button" role="menuitem" className="popover-row" onClick={() => makeBill(menuItem.id)}>
                    <Glyph name="repeat" size={18} />
                    Make it a bill
                  </button>
                )}
                <button type="button" role="menuitem" className="popover-row" onClick={() => (setMenu(null), setFilters({ q: menuItem.title }))}>
                  <Glyph name="magnify" size={18} />
                  <span className="popover-row-text">Show all from {menuItem.title}</span>
                </button>
                <button type="button" role="menuitem" className="popover-row" onClick={() => leave.ask(() => openRow(menuItem.id))}>
                  <Glyph name="dock-right" size={18} />
                  Open details
                  <span className="kbd menu-key">Enter</span>
                </button>
                <span className="popover-rule" aria-hidden="true" />
                <button type="button" role="menuitem" className="popover-row" data-tone="over" onClick={() => (setMenu(null), removeRows([menuItem.id], `${menuItem.title} deleted`))}>
                  <Icon name="delete-outline" size={18} />
                  Delete
                  <span className="kbd menu-key">Del</span>
                </button>
              </Floating>
            )}
          </section>
        </div>
        {selected.size > 0 && (
          <div className="bulk-slot" data-only="sidebar rail rail-one-column">
            <div role="toolbar" aria-label="Selected rows" className="bulk-bar motion-rise">
              <button type="button" className="bulk-close press" aria-label="Clear selection" onClick={() => setSelected(new Set())}>
                <Icon name="close" size={20} />
              </button>
              <span className="bulk-count num">
                {selected.size} selected{selectedOut ? `, −${formatMoney(selectedOut, ledger.currency)}` : ''}
              </span>
              <span className="bulk-rule" aria-hidden="true" />
              <BulkAction
                label="Category"
                icon={<Glyph name="tag-outline" size={18} />}
                render={<button ref={bulkCategory} type="button" className="bulk-btn press" aria-haspopup="listbox" aria-expanded={bulkOpen === 'category'} onClick={() => setBulkOpen(bulkOpen === 'category' ? null : 'category')} />}
              />
              {bulkOpen === 'category' && (
                <Floating anchor={bulkCategory} role="listbox" label="Category for selected rows" side="top" className="bulk-pop" onClose={() => setBulkOpen(null)}>
                    {categories.map((category) => (
                      <button type="button" role="option" aria-selected={false} key={category.id} className="popover-row" onClick={() => editRows([...selected], { categoryId: category.id }, `${selected.size} moved to ${category.name}`)}>
                        <Bubble icon={category.icon} color={category.color} size={26} glyph={14} />
                        <span className="popover-row-text">{category.name}</span>
                      </button>
                    ))}
                </Floating>
              )}
              <BulkAction
                label="Wallet"
                icon={<Glyph name="wallet-outline" size={18} />}
                render={<button ref={bulkWallet} type="button" className="bulk-btn press" aria-haspopup="listbox" aria-expanded={bulkOpen === 'wallet'} onClick={() => setBulkOpen(bulkOpen === 'wallet' ? null : 'wallet')} />}
              />
              {bulkOpen === 'wallet' && (
                <Floating anchor={bulkWallet} role="listbox" label="Wallet for selected rows" side="top" className="bulk-pop" onClose={() => setBulkOpen(null)}>
                    {ledger.wallets
                      .filter((wallet) => wallet.currency === ledger.currency)
                      .map((wallet) => (
                        <button type="button" role="option" aria-selected={false} key={wallet.id} className="popover-row" onClick={() => editRows([...selected], { walletId: wallet.id }, `${selected.size} moved to ${ledger.walletNames[wallet.id] ?? wallet.name}`)}>
                          <Bubble mdi icon={wallet.icon} color={wallet.color} size={26} glyph={14} />
                          <span className="popover-row-text">{wallet.name}</span>
                        </button>
                      ))}
                </Floating>
              )}
              <BulkAction
                label="Split"
                icon={<Glyph name="account-multiple-outline" size={18} />}
                render={
                  <button
                    ref={bulkSplit}
                    type="button"
                    className="bulk-btn press"
                    aria-haspopup={splitByChat() ? 'menu' : undefined}
                    aria-expanded={splitByChat() ? bulkOpen === 'split' : undefined}
                    disabled={!bulkSplitIds.length}
                    onClick={() => (splitByChat() ? setBulkOpen(bulkOpen === 'split' ? null : 'split') : openSplit(bulkSplitIds))}
                  />
                }
              />
              {bulkOpen === 'split' && (
                <SplitChoice
                  anchor={bulkSplit}
                  billIds={bulkSplitIds}
                  title={`Split ${formatMoney(bulkSplitMinor, ledger.projection.transactionsById[bulkSplitIds[0]!]?.currency ?? ledger.currency)}`}
                  side="top"
                  onClose={() => setBulkOpen(null)}
                />
              )}
              <BulkAction
                label="Export CSV"
                icon={<Glyph name="tray-arrow-down" size={18} />}
                render={<a className="bulk-btn press" download={`moni-activity-${today}.csv`} href={`data:text/csv;charset=utf-8,${encodeURIComponent(activityCsv(selectedRows))}`} />}
              />
              <BulkAction
                label="Delete"
                icon={<Icon name="delete-outline" size={18} />}
                kbd="Del"
                render={<button type="button" className="bulk-btn bulk-delete press" onClick={() => removeRows([...selected], `${selected.size} deleted`)} />}
              />
            </div>
          </div>
        )}
      </div>
      <SidePanel
        label={splitting ? 'Split' : makingBill ? 'New bill' : 'Transaction'}
        name="transaction"
        item={splitting ? `${open?.id}/split` : makingBill ? `${open?.id}/bill` : openId}
        back={splitting || makingBill ? 'Transaction' : 'Activity'}
        onBack={splitting ? endSplit : makingBill ? () => leave.ask(() => setBillFor(null)) : undefined}
        steps={makingBill || splitting ? undefined : { noun: 'transaction', position: openIndex === -1 ? '' : `${openIndex + 1} of ${all.length}`, onMove: (by) => leave.ask(() => move(by)), first: openIndex === 0, last: openIndex === all.length - 1 }}
        actions={
          open && open.debtActivityId === null && !makingBill && !splitting ? (
            <button type="button" className="icon-round icon-round-line icon-round-key side-panel-step press" aria-label="Delete transaction (Del)" onClick={() => removeRows([open.id], `${items.find((item) => item.id === open.id)?.title ?? 'Transaction'} deleted`)}>
              <Icon name="delete-outline" size={20} />
              <span className="kbd kbd-inline">Del</span>
            </button>
          ) : openLoading ? (
            <button type="button" className="icon-round icon-round-line icon-round-key side-panel-step" aria-label="Delete transaction (Del)" disabled>
              <Icon name="delete-outline" size={20} />
              <span className="kbd kbd-inline">Del</span>
            </button>
          ) : undefined
        }
        open={(Boolean(open) || openLoading) && !pane}
        onClose={() => leave.ask()}
      >
        {open && splitting && splitAsk ? (
          <SplitView
            key={splitAsk.billIds.join()}
            ledger={ledger}
            billIds={splitAsk.billIds}
            definition={splitAsk.definition}
            onBack={endSplit}
            onDone={() => {
              endSplit();
              if (splitAsk.billIds.length > 1) setSelected(new Set());
            }}
          />
        ) : open && makingBill ? (
          <BillForm key={open.id} ledger={ledger} transaction={open} onClose={() => leave.ask(() => setBillFor(null))} onSaved={() => setBillFor(null)} onChanged={setPanelChanged} />
        ) : open ? (
          <DetailPane
            ledger={ledger}
            transaction={open}
            bill={billOf(open)}
            onClose={() => leave.ask(close)}
            onChanged={setPanelChanged}
            onDelete={() => removeRows([open.id], `${items.find((item) => item.id === open.id)?.title ?? 'Transaction'} deleted`)}
            onMakeBill={() => setBillFor(open.id)}
          />
        ) : openLoading ? (
          <DetailPaneLoading onClose={close} />
        ) : null}
      </SidePanel>
      {leave.dialog}
      {creating && (
        <NewCategoryDialog
          ledger={ledger}
          type={creating.item.kind === 'income' ? 'income' : 'expense'}
          name={creating.name}
          onClose={(made) => {
            const { item } = creating;
            setCreating(null);
            if (made) saveCell(item, made.id, made.name);
          }}
        />
      )}
      {confirming && (
        <ConfirmDelete
          items={confirming.ids.map((id) => items.find((item) => item.id === id)).filter((item): item is Shown => Boolean(item))}
          currency={ledger.currency}
          onCancel={() => setConfirming(null)}
          onDelete={confirmRemove}
        />
      )}
    </Page>
  );
}

/** A bulk bar action: its icon and word, or only the icon with the word as a tooltip when the bar is narrow. */
function BulkAction({ label, icon, kbd, render }: { label: string; icon: ReactNode; kbd?: string; render: ReactElement }) {
  return (
    <Tooltip type="label" delay={300}>
      <TooltipTrigger render={render}>
        {icon}
        <span className="bulk-label">{label}</span>
        {kbd && <span className="kbd kbd-on-ink bulk-kbd">{kbd}</span>}
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={10} className="bulk-tip">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
