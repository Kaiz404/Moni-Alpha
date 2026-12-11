import type { FinanceWallet } from '@repo/core';
import { describe, expect, it } from 'vitest';
import { firstWalletCurrency } from '../main-currency';

const wallet = (currency: string, createdAt: string | null, extra: Partial<FinanceWallet> = {}) =>
  ({ id: currency, currency, createdAt, displayOrder: 0, isActive: true, ...extra }) as FinanceWallet;

describe('firstWalletCurrency', () => {
  it('is the oldest wallet’s currency, whatever the strip’s order', () => {
    expect(firstWalletCurrency([wallet('USD', '2026-12-02T00:00:00Z', { displayOrder: 0 }), wallet('GBP', '2026-12-01T00:00:00Z', { displayOrder: 1 })])).toBe('GBP');
  });

  it('counts a wallet the server has not stamped yet as the newest', () => {
    expect(firstWalletCurrency([wallet('JPY', null), wallet('MYR', '2026-12-01T00:00:00Z')])).toBe('MYR');
    expect(firstWalletCurrency([wallet('JPY', null)])).toBe('JPY');
  });

  it('skips archived wallets and is null with none', () => {
    expect(firstWalletCurrency([wallet('USD', '2026-11-01T00:00:00Z', { isActive: false }), wallet('EUR', '2026-12-01T00:00:00Z')])).toBe('EUR');
    expect(firstWalletCurrency([])).toBeNull();
  });
});
