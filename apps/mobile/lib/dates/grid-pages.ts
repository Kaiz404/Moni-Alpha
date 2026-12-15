import {
  addDays,
  dayLabel,
  dayOfMonth,
  daysInMonth,
  firstDayOf,
  monthName,
  monthOf,
  monthsBetween,
  shiftMonth,
  weekday,
  yearsOfMonths,
  type DayKey,
  type MonthKey,
} from '@repo/core';

export type GridCell = {
  id: string;
  label: string;
  accessibilityLabel: string;
};

/**
 * One screen of the grid picker. `null` holds an empty slot: the days before the 1st, or a month
 * or day that can't be picked, so the grid keeps its shape without showing it (#141).
 */
export type GridPage = { label: string; cells: readonly (GridCell | null)[] };

export type GridLayout = { columns: number; heads?: readonly string[]; pages: readonly GridPage[] };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SIX_WEEKS = 42;
const WEEKDAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function shortMonth(month: number): string {
  return MONTHS[month - 1] ?? '';
}

/** A year a page, oldest first; ids are `YYYY-MM`, and months outside `first` to `last` are empty. */
export function yearMonthGrid(first: MonthKey, last: MonthKey): GridLayout {
  return {
    columns: 4,
    pages: yearsOfMonths(first, last).map(({ year, months }) => ({
      label: year,
      cells: months.map((month) =>
        month < first || month > last
          ? null
          : { id: month, label: shortMonth(Number(month.slice(5))), accessibilityLabel: `${monthName(month)} ${year}` },
      ),
    })),
  };
}

/**
 * A month a page, Sunday first, always six weeks (42 cells) so paging never resizes the sheet, from `first`'s month to `last`'s; days outside them are empty.
 * `kept`, the date already set, stays pickable and its month is shown even when it falls outside,
 * such as an overdue due date.
 */
export function dayGrid(first: DayKey, last: DayKey, today: DayKey, kept: DayKey | null = null): GridLayout {
  const start = monthOf(kept && kept < first ? kept : first);
  const end = monthOf(kept && kept > last ? kept : last);
  const pages = Array.from({ length: monthsBetween(start, end) + 1 }, (_, offset) => {
    const month = shiftMonth(start, offset);
    const firstOfMonth = firstDayOf(month);
    const days = Array.from({ length: daysInMonth(month) }, (_, index): GridCell | null => {
      const day = addDays(firstOfMonth, index);
      if (day !== kept && (day < first || day > last)) return null;
      return { id: day, label: String(dayOfMonth(day)), accessibilityLabel: dayLabel(day, today) };
    });
    const cells: (GridCell | null)[] = [...Array<null>(weekday(firstOfMonth)).fill(null), ...days];
    while (cells.length < SIX_WEEKS) cells.push(null);
    return { label: `${monthName(month)} ${month.slice(0, 4)}`, cells };
  });
  return { columns: 7, heads: WEEKDAY_INITIALS, pages };
}

/** The page holding `id`, else the first. */
export function pageOf(layout: GridLayout, id: string | null): number {
  if (!id) return 0;
  return Math.max(0, layout.pages.findIndex((page) => page.cells.some((cell) => cell?.id === id)));
}
