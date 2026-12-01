import { readFileSync } from 'node:fs';

import { categoryIconNames } from '@repo/types';
import { describe, expect, it } from 'vitest';

import { byCategoryRank, categoryPrefsFromRows, moveCategory } from '../category-order';
import { projectCategories } from '../projection';
import { categoryList, expenseCategories, recentExpenseCategories } from '../selections';
import { planCategoryArrangement } from '../../write-plans/categories';

const STAMP = '2026-12-01T00:00:00.000Z';
const preset = (id: string, name: string, order: number, type = 'expense') => ({
  id,
  user_id: null,
  name,
  type,
  icon: 'cart',
  color: '#6FD08C',
  is_active: true,
  display_order: order,
  created_at: STAMP,
  updated_at: STAMP,
});
const categories = {
  food: preset('food', 'Food & Dining', 1),
  groceries: preset('groceries', 'Groceries', 2),
  fuel: preset('fuel', 'Fuel', 5),
  other: preset('other', 'Other Expenses', 20),
  salary: preset('salary', 'Salary', 1, 'income'),
  mine: { ...preset('mine', 'Pets', 101), user_id: 'kai', color: '#FC7F78' },
};
const pref = (id: string, category: string, position: number, hidden = false, updated = STAMP) => ({
  id,
  user_id: 'kai',
  category_id: category,
  position,
  hidden,
  created_at: STAMP,
  updated_at: updated,
});

describe("the user's category order", () => {
  it('lists the catalogue order until the user arranges it', () => {
    const listed = categoryList(Object.values(projectCategories(categories, {})));
    expect(listed.map((row) => [row.name, row.hidden])).toEqual([
      ['Food & Dining', false],
      ['Groceries', false],
      ['Fuel', false],
      ['Other Expenses', false],
      ['Pets', false],
      ['Salary', false],
    ]);
  });

  it('sorts expenses before income, each in its own order, though both count ranks from 1', () => {
    const projected = Object.values(projectCategories(categories, {}));
    expect(projected.sort(byCategoryRank).map((row) => row.name)).toEqual([
      'Food & Dining',
      'Groceries',
      'Fuel',
      'Other Expenses',
      'Pets',
      'Salary',
    ]);
  });

  it("puts arranged categories in the user's places and the rest after, hidden ones kept in the list", () => {
    const prefs = {
      p1: pref('p1', 'other', 0),
      p2: pref('p2', 'fuel', 1, true),
      p3: pref('p3', 'food', 2),
    };
    const arranged = Object.values(projectCategories(categories, prefs));
    expect(categoryList(arranged).map((row) => `${row.name}${row.hidden ? ' (hidden)' : ''}`)).toEqual([
      'Other Expenses',
      'Fuel (hidden)',
      'Food & Dining',
      'Groceries',
      'Pets',
      'Salary',
    ]);
    expect(expenseCategories(arranged, 'kai').map((row) => row.name)).toEqual([
      'Other Expenses',
      'Food & Dining',
      'Groceries',
      'Pets',
    ]);
  });

  it('takes the newest of two devices’ arrangements and ignores deleted ones', () => {
    const prefs = categoryPrefsFromRows({
      old: pref('old', 'fuel', 0, true, '2026-12-01T08:00:00.000Z'),
      new: pref('new', 'fuel', 3, false, '2026-12-01T09:00:00.000Z'),
      gone: { ...pref('gone', 'food', 0, true, '2026-12-01T10:00:00.000Z'), deleted: true },
    });
    expect([...prefs.values()].map(({ id, categoryId, position, hidden }) => ({ id, categoryId, position, hidden }))).toEqual([
      { id: 'new', categoryId: 'fuel', position: 3, hidden: false },
    ]);
  });

  it('never offers a hidden category as a recent one', () => {
    const arranged = Object.values(projectCategories(categories, { p: pref('p', 'fuel', 0, true) }));
    const spend = (id: string, categoryId: string, day: string) =>
      ({ id, userId: 'kai', type: 'expense', categoryId, transactionDate: `2026-12-0${day}T10:00:00.000Z` }) as never;
    expect(recentExpenseCategories(arranged, [spend('a', 'fuel', '2'), spend('b', 'food', '1')], 'kai').map((row) => row.name)).toEqual([
      'Food & Dining',
    ]);
  });
});

describe('Reorder and the eye', () => {
  const ctx = { userId: 'kai', now: '2026-12-02T10:00:00.000Z', newId: (() => { let n = 0; return () => `new-${(n += 1)}`; })() };

  it('places every category the first time, then writes only what changed', () => {
    const first = planCategoryArrangement(
      [
        { id: 'groceries', hidden: false },
        { id: 'food', hidden: true },
      ],
      new Map(),
      ctx,
    );
    expect(first).toEqual({
      kind: 'writes',
      result: null,
      writes: {
        insert: [
          { table: 'user_category_prefs', row: { id: 'new-1', user_id: 'kai', category_id: 'groceries', position: 0, hidden: false, deleted: false } },
          { table: 'user_category_prefs', row: { id: 'new-2', user_id: 'kai', category_id: 'food', position: 1, hidden: true, deleted: false } },
        ],
        patch: [],
        softDelete: [],
      },
    });

    const prefs = categoryPrefsFromRows({ a: pref('a', 'groceries', 0), b: pref('b', 'food', 1, true) });
    expect(planCategoryArrangement([{ id: 'groceries', hidden: false }, { id: 'food', hidden: false }], prefs, ctx)).toEqual({
      kind: 'writes',
      result: null,
      writes: {
        insert: [],
        patch: [{ table: 'user_category_prefs', id: 'b', patch: { position: 1, hidden: false, updated_at: '2026-12-02T10:00:00.000Z' } }],
        softDelete: [],
      },
    });
  });

  it('moves one category up or down for a screen reader', () => {
    expect(moveCategory(['a', 'b', 'c'], 'c', 1)).toEqual(['a', 'c', 'b']);
    expect(moveCategory(['a', 'b', 'c'], 'a', -1)).toEqual(['a', 'b', 'c']);
    expect(moveCategory(['a', 'b', 'c'], 'x', 0)).toEqual(['a', 'b', 'c']);
  });
});

describe('the migration to one flat set (20261202000000)', () => {
  const sql = readFileSync(
    new URL('../../../../../supabase/migrations/20261202000000_flat_categories.sql', import.meta.url),
    'utf8',
  );
  const values = (after: string) =>
    [...sql.slice(sql.indexOf(after)).split(/\) AS /)[0]!.matchAll(/\('([^']+)', '?([^')]+)'?(?:, '([^']+)')?\)/g)].map((match) =>
      match.slice(1).filter(Boolean),
    );

  it("moves each retired preset's rows to the owner's choice, and TNG Reloads nowhere", () => {
    expect(values('CREATE TEMP TABLE category_moves')).toEqual([
      ['Tolls', 'Transportation'],
      ['Transit', 'Transportation'],
      ['Takaful', 'Healthcare'],
      ['PTPTN', 'Education'],
    ]);
    expect(sql).toMatch(/name IN \('Tolls', 'Transit'\)\s+AND is_active/);
  });

  it("accepts exactly the schema's icons", () => {
    const allowed = sql.slice(sql.indexOf('ARRAY['), sql.indexOf(']));'));
    expect([...allowed.matchAll(/'([a-z-]+)'/g)].map((match) => match[1])).toEqual([...categoryIconNames]);
  });

  it('adds the seven presets with icons the app knows and colours from the chart set', () => {
    const chartSet = [...readFileSync(new URL('../../../../../docs/redesign/tokens.md', import.meta.url), 'utf8').matchAll(
      /^\| \w+ \([^)]+\) \| (#[0-9A-F]{6}) \|/gm,
    )].map((match) => match[1]);
    const added = values('INSERT INTO public.categories');
    expect(added.map(([name]) => name)).toEqual(['Groceries', 'Coffee & Snacks', 'Fuel', 'Bills & Utilities', 'Personal care', 'Fitness', 'Family']);
    for (const [, icon, color] of added) {
      expect(categoryIconNames).toContain(icon);
      expect(chartSet).toContain(color);
    }
  });
});
