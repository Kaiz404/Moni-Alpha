import { describe, expect, it } from 'vitest';
import { currencyChoices, firstWalletCurrency, parseBalance } from '../currencies';

describe('the main currency', () => {
  it('names each currency in sentence case with the symbol the phone prints, by name', () => {
    const choices = currencyChoices();
    expect(choices.slice(0, 2).map((choice) => choice.name)).toEqual(['Afghan Afghani', 'Albanian lek']);
    expect(choices.find((choice) => choice.code === 'TRY')).toEqual({ code: 'TRY', name: 'Turkish lira', plural: 'lira', symbol: '₺', decimals: 2 });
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
    expect(parseBalance('2,281.80', 'MYR')).toBe(228180);
    expect(parseBalance('RM 86.4', 'MYR')).toBe(8640);
    expect(parseBalance('', 'MYR')).toBe(0);
    expect(parseBalance('-120', 'MYR')).toBe(-12000);
    expect(parseBalance('12.345', 'MYR')).toBeNull();
    expect(parseBalance('1.2.3', 'MYR')).toBeNull();
    expect(parseBalance('12.', 'MYR')).toBe(1200);
    expect(parseBalance('99999999999999', 'MYR')).toBeNull();
  });

  it("takes no more decimals than the wallet's currency has", () => {
    expect(parseBalance('1,280', 'JPY')).toBe(128000);
    expect(parseBalance('12.50', 'JPY')).toBeNull();
    expect(parseBalance('12.', 'JPY')).toBe(1200);
  });
});
