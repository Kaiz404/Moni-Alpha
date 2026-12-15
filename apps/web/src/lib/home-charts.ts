import { NO_CATEGORY_NAME, formatMoney, type CategorySlice, type FinanceCategory } from '@repo/core';
import { legacyColor } from '@repo/types';

/** How a slice of spending draws: its name, the bubble's glyph and colour, and the fill a ring or bar takes. */
type CategoryLook = { name: string; icon: string | null; color: string | null; fill: string };

const OTHER_FILL = 'var(--color-category-other)';
const NO_CATEGORY_FILL = 'var(--color-inactive)';

/** Other is the Other colour with `dots-horizontal`; spending with no category is the neutral "?" bubble. */
export function categoryLook(slice: CategorySlice, categoriesById: Readonly<Record<string, FinanceCategory>>): CategoryLook {
  if (slice.kind === 'other') return { name: 'Other', icon: 'dots-horizontal', color: OTHER_FILL, fill: OTHER_FILL };
  const category = slice.categoryId === null ? undefined : categoriesById[slice.categoryId];
  if (!category) return { name: NO_CATEGORY_NAME, icon: null, color: null, fill: NO_CATEGORY_FILL };
  const color = legacyColor(category.color) ?? null;
  return { name: category.name, icon: category.icon, color, fill: color ?? NO_CATEGORY_FILL };
}

/** "RM1,204.70" as the hero sets it: the unit and the cents small and raised beside the whole amount. */
export function amountParts(minor: number, currency: string): { unit: string; whole: string; cents: string } {
  const text = formatMoney(minor, currency);
  const match = /^([^\d]*)([\d,]+)(\.\d+)?$/.exec(text);
  if (!match) return { unit: '', whole: text, cents: '' };
  return { unit: match[1]!, whole: match[2]!, cents: match[3] ?? '' };
}
