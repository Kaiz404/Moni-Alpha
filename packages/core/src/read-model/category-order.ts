import type { CategoryPref } from '@repo/types';

import type { RawTable } from './projection';
import { isLiveRow } from './rows';
import type { FinanceCategory } from './types';

/** The user's arrangement of each category they arranged, by category id. */
export type CategoryPrefs = ReadonlyMap<string, CategoryPref>;

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/** One arrangement per category: two offline devices can each write one, so the newest wins. */
export function categoryPrefsFromRows(table: RawTable): Map<string, CategoryPref> {
  const latest = new Map<string, CategoryPref>();
  for (const row of Object.values(table)) {
    if (!isLiveRow(row)) continue;
    const categoryId = text(row.category_id);
    const position = Number(row.position);
    if (!categoryId || !Number.isInteger(position) || position < 0) continue;
    const pref: CategoryPref = {
      id: row.id,
      userId: text(row.user_id),
      categoryId,
      position,
      hidden: row.hidden === true,
      createdAt: text(row.created_at),
      updatedAt: text(row.updated_at) || text(row.created_at),
    };
    const current = latest.get(categoryId);
    if (!current || pref.updatedAt > current.updatedAt) latest.set(categoryId, pref);
  }
  return latest;
}

/** Lists sort by the user's rank; equal ranks fall back to the name. */
export function byCategoryRank(a: Pick<FinanceCategory, 'rank' | 'name'>, b: Pick<FinanceCategory, 'rank' | 'name'>): number {
  return a.rank - b.rank || a.name.localeCompare(b.name);
}

/**
 * Every category with the user's rank and hidden flag. The categories the user arranged come first, in
 * their positions; any without an arrangement (a preset or category added since) follow in the
 * catalogue's order. A hidden category keeps its rank, so showing it again puts it back where it was.
 */
export function arrangeCategories(
  categoriesById: Readonly<Record<string, FinanceCategory>>,
  prefs: CategoryPrefs,
): Record<string, FinanceCategory> {
  const sorted = Object.values(categoriesById).sort((a, b) => {
    const left = prefs.get(a.id);
    const right = prefs.get(b.id);
    if (left && right) return left.position - right.position || a.displayOrder - b.displayOrder || a.name.localeCompare(b.name);
    if (left || right) return left ? -1 : 1;
    return a.displayOrder - b.displayOrder || a.name.localeCompare(b.name);
  });
  return Object.fromEntries(
    sorted.map((category, rank) => [category.id, { ...category, rank, hidden: prefs.get(category.id)?.hidden ?? false }]),
  );
}

/** `ids` with `id` moved to index `to`, for Reorder's Move up and Move down. */
export function moveCategory(ids: readonly string[], id: string, to: number): string[] {
  const next = ids.filter((each) => each !== id);
  if (next.length === ids.length) return [...ids];
  next.splice(Math.min(Math.max(to, 0), next.length), 0, id);
  return next;
}
