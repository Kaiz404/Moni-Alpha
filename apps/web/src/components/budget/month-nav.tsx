'use client';

import { monthName, shiftMonth } from '@repo/core';
import type { ViewPrefs } from '@repo/types';
import { MonthField } from '@/components/controls/date-picker';
import { Glyph } from '@/components/ledger/glyph';
import { Block } from '@/components/states/skeleton';

export type BudgetView = ViewPrefs['budget_view'];

/** The month stepper. `month` is null for the one render before the clock is read, so the server's HTML holds no date. */
export function MonthNav({
  month,
  first,
  current,
  onChange,
}: {
  month: string | null;
  first: string;
  current: string;
  onChange: (month: string) => void;
}) {
  if (month === null) {
    return (
      <div className="month-nav">
        <button type="button" className="round-btn" aria-label="Last month" disabled>
          <Glyph name="chevron-left" />
        </button>
        <span className="select-trigger chip">
          <Block w={104} h={16} />
        </span>
        <button type="button" className="round-btn" aria-label="Next month" disabled>
          <Glyph name="chevron-right" />
        </button>
      </div>
    );
  }
  return (
    <div className="month-nav">
      <button type="button" className="round-btn" aria-label={monthName(shiftMonth(month, -1))} onClick={() => onChange(shiftMonth(month, -1))}>
        <Glyph name="chevron-left" />
      </button>
      <MonthField label="Month" className="chip press" value={month} first={first < month ? first : month} last={current} onChange={onChange} />
      <button type="button" className="round-btn" aria-label={monthName(shiftMonth(month, 1))} disabled={month >= current} onClick={() => onChange(shiftMonth(month, 1))}>
        <Glyph name="chevron-right" />
      </button>
    </div>
  );
}

export function ViewSwitch({ view, onChange }: { view: BudgetView; onChange: (view: BudgetView) => void }) {
  return (
    <div className="seg-tabs" role="radiogroup" aria-label="Budget view">
      {(['month', 'calendar'] as const).map((value) => (
        <button key={value} type="button" role="radio" aria-checked={view === value} onClick={() => onChange(value)}>
          {value === 'month' ? 'Month' : 'Calendar'}
        </button>
      ))}
    </div>
  );
}
