import { describe, expect, it } from 'vitest';

import { currencyInfo } from '../currencies';
import { suggestedCurrency } from '../currency-region';

describe('currencyInfo', () => {
  it('names a currency the old list lacked, and reads an unknown code as itself', () => {
    expect(currencyInfo('rub')).toEqual({ code: 'RUB', name: 'Russian ruble', plural: 'Russian rubles', symbol: '₽', decimals: 2 });
    expect(currencyInfo('XCD')).toEqual({ code: 'XCD', name: 'East Caribbean dollar', plural: 'East Caribbean dollars', symbol: 'EC$', decimals: 2 });
    expect(currencyInfo('XYZ')).toEqual({ code: 'XYZ', name: 'XYZ', plural: 'XYZ', symbol: 'XYZ', decimals: 2 });
  });

  it('holds every currency Moni can suggest', () => {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const suggested = [...letters].flatMap((a) =>
      [...letters].map((b) => suggestedCurrency(`en-${a}${b}`, '')).filter((code): code is string => code !== null),
    );
    expect(suggested).toContain('TWD');
    expect(suggested.filter((code) => currencyInfo(code).name === code)).toEqual([]);
  });
});
