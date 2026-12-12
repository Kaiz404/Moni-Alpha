import { describe, expect, it } from 'vitest';
import { currencyChoices, firstWalletCurrency, parseBalance } from '../currencies';

describe('the main currency', () => {
  it('names each current currency in sentence case with its symbol, by name', () => {
    expect(currencyChoices(['USD', 'MYR', 'XAU', 'HKD', 'EUR'])).toEqual([
      { code: 'EUR', name: 'Euro', symbol: '€' },
      { code: 'HKD', name: 'Hong Kong dollar', symbol: 'HK$' },
      { code: 'MYR', name: 'Malaysian ringgit', symbol: 'RM' },
      { code: 'USD', name: 'US dollar', symbol: 'US$' },
    ]);
  });
});

describe("a first wallet's currency", () => {
  it('starts from the time zone, then the language region, else US dollars', () => {
    expect(firstWalletCurrency('en-US', 'Asia/Kuala_Lumpur')).toBe('MYR');
    expect(firstWalletCurrency('ja-JP', 'America/New_York')).toBe('JPY');
    expect(firstWalletCurrency('en', 'Europe/Berlin')).toBe('USD');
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
    expect(parseBalance('12.')).toBe(1200);
    expect(parseBalance('99999999999999')).toBeNull();
  });
});
