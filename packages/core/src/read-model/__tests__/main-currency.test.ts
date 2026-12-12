import { describe, expect, it } from 'vitest';

import { firstWalletCurrency, mainCurrencyOf, walletChoices } from '../main-currency';
import type { FinanceWallet } from '../types';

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

describe('mainCurrencyOf', () => {
  const gbp = wallet('GBP', '2026-12-01T00:00:00Z');

  it('is the stored currency when there is one', () => {
    expect(mainCurrencyOf('sgd', [gbp])).toBe('SGD');
  });

  it('is the first wallet’s while none is stored', () => {
    expect(mainCurrencyOf(undefined, [gbp])).toBe('GBP');
    expect(mainCurrencyOf('', [gbp])).toBe('GBP');
  });

  it('is MYR with no currency and no wallet', () => {
    expect(mainCurrencyOf(null, [])).toBe('MYR');
  });
});

describe('walletChoices', () => {
  const wallets = [{ id: 'yen', currency: 'JPY' }, { id: 'cash', currency: 'MYR' }, { id: 'bank', currency: 'MYR' }];

  it('offers every wallet, the main currency first', () => {
    expect(walletChoices(wallets, 'MYR').map((each) => each.id)).toEqual(['cash', 'bank', 'yen']);
  });

  it('keeps one currency when locked, and leaves out the wallet named', () => {
    expect(walletChoices(wallets, 'JPY', { lockedTo: 'MYR', exclude: 'cash' }).map((each) => each.id)).toEqual(['bank']);
  });
});
