import { z } from 'zod';

/** The periods Home reads spending over. */
export const spendPeriodSchema = z.enum(['today', '7d', '30d', 'month', '90d', '1y', 'all']);
export type SpendPeriod = z.infer<typeof spendPeriodSchema>;

/** A balance chart's range; `1m` is the calendar month so far. */
export const chartRangeSchema = z.enum(['1m', '7d', '30d', '90d', '1y', 'all']);
export type ChartRange = z.infer<typeof chartRangeSchema>;

/** Where you spend's range. */
export const placeRangeSchema = z.enum(['7d', '30d', 'all']);
export type PlaceRangeKey = z.infer<typeof placeRangeSchema>;

/** The web Activity table's sortable columns. */
export const activitySortKeySchema = z.enum(['date', 'merchant', 'category', 'wallet', 'source', 'amount']);
export type ActivitySortKey = z.infer<typeof activitySortKeySchema>;

/**
 * Every view choice the account remembers, on the phone and the web (taste rule L14): periods, sorts and
 * view modes, never a search or a filter. Stored in `profiles.preferences.view_prefs`; a missing or no
 * longer valid value reads as its default.
 */
export const viewPrefsSchema = z.object({
  home_ring: spendPeriodSchema.catch('30d'),
  home_categories: spendPeriodSchema.catch('7d'),
  budget_view: z.enum(['month', 'calendar']).catch('month'),
  wallet_range: chartRangeSchema.catch('1m'),
  net_worth_range: chartRangeSchema.catch('30d'),
  net_worth_view: z.enum(['total', 'by-wallet']).catch('total'),
  places_range: placeRangeSchema.catch('30d'),
  places_sort: z.enum(['spent', 'visits']).catch('spent'),
  activity_show: z.enum(['table', 'list']).catch('table'),
  activity_sort: z
    .object({ key: activitySortKeySchema, dir: z.enum(['asc', 'desc']) })
    .catch({ key: 'date', dir: 'desc' }),
  merchants_sort: z.enum(['payments', 'name']).catch('payments'),
});

export type ViewPrefs = z.infer<typeof viewPrefsSchema>;
export type ViewPrefKey = keyof ViewPrefs;

export const VIEW_PREF_DEFAULTS: ViewPrefs = viewPrefsSchema.parse({});
