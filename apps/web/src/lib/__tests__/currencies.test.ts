import { describe, expect, it } from 'vitest';
import { currencyChoices, firstWalletCurrency } from '../currencies';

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
