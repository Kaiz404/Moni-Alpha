import { noCategoryIcon } from '@repo/types';
import type { CategorySlice, FinanceCategory } from '@repo/core';

import type { IconSymbolName } from '@/components/ui/icon-symbol';
import type { ThemeTokens } from '@/hooks/use-theme-tokens';
import { resolveTransactionIcon } from '@/lib/transactions/icon';

export type CategoryLook = {
  key: string;
  name: string;
  icon: IconSymbolName;
  /** Null draws the neutral bubble: spending with no category. */
  color: string | null;
  /** The colour of its ring arc or bar segment, never null. */
  mark: string;
};

/** How a slice of Home's split looks: its category's name, glyph and solid colour, or Other. */
export function categoryLook(
  slice: CategorySlice,
  categoriesById: Readonly<Record<string, FinanceCategory>>,
  tokens: ThemeTokens,
): CategoryLook {
  if (slice.kind === 'other')
    return { key: 'other', name: 'Other', icon: 'dots-horizontal', color: tokens.categoryOther, mark: tokens.categoryOther };
  const category = slice.categoryId ? categoriesById[slice.categoryId] : undefined;
  if (!category)
    return { key: 'none', name: 'No category', icon: noCategoryIcon, color: null, mark: tokens.categoryOther };
  return {
    key: category.id,
    name: category.name,
    icon: resolveTransactionIcon(category.icon, 'expense'),
    color: category.color,
    mark: category.color ?? tokens.categoryOther,
  };
}
