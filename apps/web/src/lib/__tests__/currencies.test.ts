import { describe, expect, it } from 'vitest';
import { currencyChoices, parseBalance, suggestedCurrency } from '../currencies';

describe('the main currency', () => {
  it('suggests from the language region, else the time zone, else nothing', () => {
    expect(suggestedCurrency('en-MY', 'Europe/London')).toBe('MYR');
    expect(suggestedCurrency('en-US', 'Asia/Kuala_Lumpur')).toBe('USD');
    expect(suggestedCurrency('en', 'Asia/Kuala_Lumpur')).toBe('MYR');
    expect(suggestedCurrency('en', 'Antarctica/Troll')).toBeNull();
  });

  it('names each current currency in sentence case with its symbol, by name', () => {
    expect(currencyChoices(['USD', 'MYR', 'XAU', 'HKD', 'EUR'])).toEqual([
      { code: 'EUR', name: 'Euro', symbol: '€' },
      { code: 'HKD', name: 'Hong Kong dollar', symbol: 'HK$' },
      { code: 'MYR', name: 'Malaysian ringgit', symbol: 'RM' },
      { code: 'USD', name: 'US dollar', symbol: 'US$' },
    ]);
  });
});

describe('a balance as typed', () => {
  it('reads a starting balance as typed, and refuses what is not money', () => {
    expect(parseBalance('2,281.80')).toBe(228180);
    expect(parseBalance('RM 86.4')).toBe(8640);
    expect(parseBalance('')).toBe(0);
    expect(parseBalance('-120')).toBe(-12000);
    expect(parseBalance('12.345')).toBeNull();
    expect(parseBalance('1.2.3')).toBeNull();
  });
});
