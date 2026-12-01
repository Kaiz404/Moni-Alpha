import { NO_CATEGORY_NAME, formatMoney, type CategorySlice, type FinanceCategory } from '@repo/core';
import { legacyColor } from '@repo/types';

/** How a slice of spending draws: its name, the bubble's glyph and colour, and the fill a ring or bar takes. */
export type CategoryLook = { name: string; icon: string | null; color: string | null; fill: string };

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

export const RING_STROKE = 11;
export const RING_COUNT = 4;
const RING_STEP = 15;

/**
 * The hero's ring `index` (0 outermost) in a `box`-wide square: its radius, and the arc from 12 o'clock
 * clockwise for `share` of the circle (tokens.md § Home field and hero). A full share stops just short.
 */
export function ringArc(box: number, index: number, share: number): { radius: number; d: string } {
  const centre = box / 2;
  const radius = centre - RING_STROKE / 2 - 1 - index * RING_STEP;
  const end = -90 + 360 * Math.min(Math.max(share, 0), 0.9999);
  const at = (degrees: number) => {
    const angle = (degrees * Math.PI) / 180;
    return `${round(centre + radius * Math.cos(angle))},${round(centre + radius * Math.sin(angle))}`;
  };
  return { radius, d: `M${at(-90)} A${radius},${radius} 0 ${end + 90 > 180 ? 1 : 0} 1 ${at(end)}` };
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
