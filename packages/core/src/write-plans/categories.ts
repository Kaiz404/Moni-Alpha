import type { CreateCategory } from '@repo/types';

import type { CategoryPrefs } from '../read-model/category-order';
import type { FinanceCategory } from '../read-model/types';
import { planned, refused, type PlanContext, type Planned, type RowInsert, type RowPatch } from './types';

/** A user's own categories order after the presets. */
const LAST_PRESET_ORDER = 100;

/**
 * A new category of the user's, last in their list of its type. The answer is its id. `categories` is every
 * category the user sees, archived ones too, so the order never repeats; an active one of the same type and name refuses it.
 */
export function planCategoryCreate(
  category: CreateCategory,
  categories: readonly Pick<FinanceCategory, 'userId' | 'name' | 'type' | 'isActive' | 'displayOrder'>[],
  ctx: Pick<PlanContext, 'userId' | 'newId'>,
): Planned<string> {
  const name = category.name.trim();
  const seen = categories.filter((each) => each.userId === null || each.userId === ctx.userId);
  if (seen.some((each) => each.isActive && each.type === category.type && each.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase()))
    return refused('An active category with this name already exists.');
  const order = Math.max(
    LAST_PRESET_ORDER,
    ...seen.filter((each) => each.userId === ctx.userId && each.type === category.type).map((each) => each.displayOrder),
  );
  const id = ctx.newId();
  return planned(
    {
      insert: [
        {
          table: 'categories',
          row: {
            id,
            user_id: ctx.userId,
            name,
            icon: category.icon,
            color: category.color,
            type: category.type,
            is_active: true,
            display_order: order + 1,
            deleted: false,
          },
        },
      ],
    },
    id,
  );
}

/**
 * Reorder's drop and its eye: the user's whole list of one type, in order, each shown or hidden. Every
 * category in it gets its place, so none falls behind the ones arranged before; only what changed is written.
 */
export function planCategoryArrangement(
  list: readonly { id: string; hidden: boolean }[],
  prefs: CategoryPrefs,
  ctx: Pick<PlanContext, 'userId' | 'now' | 'newId'>,
): Planned<null> {
  const insert: RowInsert[] = [];
  const patch: RowPatch[] = [];
  list.forEach(({ id, hidden }, position) => {
    const pref = prefs.get(id);
    if (!pref) {
      insert.push({
        table: 'user_category_prefs',
        row: { id: ctx.newId(), user_id: ctx.userId, category_id: id, position, hidden, deleted: false },
      });
    } else if (pref.position !== position || pref.hidden !== hidden) {
      patch.push({ table: 'user_category_prefs', id: pref.id, patch: { position, hidden, updated_at: ctx.now } });
    }
  });
  return planned({ insert, patch }, null);
}
