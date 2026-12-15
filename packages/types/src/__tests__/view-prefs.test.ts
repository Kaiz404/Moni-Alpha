import { describe, expect, it } from 'vitest';
import { userPreferencesSchema } from '../user';
import { VIEW_PREF_DEFAULTS, viewPrefsSchema } from '../view-prefs';

describe('viewPrefsSchema', () => {
  it('opens Home on 30 days and Spent by category on 7 days when nothing is stored', () => {
    expect(VIEW_PREF_DEFAULTS).toEqual({
      home_ring: '30d',
      home_categories: '7d',
      budget_view: 'month',
      wallet_range: '1m',
      net_worth_range: '30d',
      net_worth_view: 'total',
      places_range: '30d',
      places_sort: 'spent',
      activity_show: 'table',
      activity_sort: { key: 'date', dir: 'desc' },
      merchants_sort: 'payments',
    });
  });

  it('keeps each stored pick and reads an invalid one as its default', () => {
    const read = viewPrefsSchema.parse({
      home_ring: 'today',
      home_categories: 'fortnight',
      budget_view: 'calendar',
      wallet_range: 7,
      activity_sort: { key: 'amount', dir: 'sideways' },
      merchants_sort: 'name',
      places_sort: null,
    });
    expect(read).toEqual({
      ...VIEW_PREF_DEFAULTS,
      home_ring: 'today',
      budget_view: 'calendar',
      merchants_sort: 'name',
    });
  });
});

describe('userPreferencesSchema view_prefs', () => {
  it.each([
    [{}, undefined],
    [{ view_prefs: 'list' }, undefined],
    [{ view_prefs: { home_ring: '90d' } }, { ...VIEW_PREF_DEFAULTS, home_ring: '90d' }],
  ])('%j reads view_prefs as %j', (stored, expected) => {
    expect(userPreferencesSchema.parse(stored).view_prefs).toEqual(expected);
  });
});
