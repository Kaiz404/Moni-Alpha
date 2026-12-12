import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { CURRENCIES, currenciesJson } from '../currencies';
import { amountDraft, amountPlaceholder, formatMoney } from '../glossary';

describe('zero-decimal currencies', () => {
  it.each([
    ['CLP', 'CLP 12,500'],
    ['UGX', 'UGX 3,700'],
    ['ISK', 'ISK 990'],
    ['PYG', '₲45,000'],
    ['JPY', '¥1,280'],
    ['XOF', 'XOF 15,000'],
  ])('write %s with no decimals', (currency, written) => {
    const minor = Number(written.replace(/\D/g, '')) * 100;
    expect(formatMoney(minor, currency)).toBe(written);
    expect(amountPlaceholder(currency)).toBe('0');
    expect(amountDraft(minor + 40, currency)).toBe(written.replace(/\D/g, ''));
  });

  it("are ones Node's ICU also writes whole", () => {
    const whole = CURRENCIES.filter((currency) => currency.decimals === 0).map(({ code }) => code);
    const icu = (code: string) => new Intl.NumberFormat('en', { style: 'currency', currency: code }).resolvedOptions().maximumFractionDigits;
    expect(whole.filter((code) => icu(code) !== 0)).toEqual([]);
  });

  it('keep cents for the three-decimal dinars, which are stored to the cent', () => {
    expect(formatMoney(123_456, 'KWD')).toBe('KWD 1,234.56');
  });

  it('match the gateway\'s currencies.json; run pnpm --filter @repo/core gen:currencies after changing the table', () => {
    const committed = readFileSync(new URL('../../../../apps/backend/internal/chat/currencies.json', import.meta.url), 'utf8');
    expect(committed).toBe(currenciesJson());
  });
});
