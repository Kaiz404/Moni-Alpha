import type { CreateProposedTransaction } from '@repo/types';

import { resolveDefaultWalletId } from '@/lib/wallets/default-wallet';
import {
  applyDefaultWallet,
  applyWalletCurrency,
  displayCurrencyForProposal,
  finalizeProposalWallet,
  lastWalletForMerchant,
  resolveInitialWalletId,
} from '@/lib/wallets/proposal-wallet';

const row = (merchant: string | null, walletId: string, transactionDate: string) => ({
  merchant,
  walletId,
  transactionDate,
});

describe('lastWalletForMerchant', () => {
  const wallets = new Set(['maybank', 'tng']);

  it('picks the wallet of the latest payment to the same merchant', () => {
    const rows = [
      row('Parking KLCC', 'maybank', '2026-10-01T09:00:00.000Z'),
      row('PARKING KLCC', 'tng', '2026-10-08T09:00:00.000Z'),
      row('Jaya Grocer', 'maybank', '2026-10-12T09:00:00.000Z'),
    ];
    expect(lastWalletForMerchant('parking klcc', rows, wallets)).toBe('tng');
  });

  it('skips wallets the sheet does not offer', () => {
    const rows = [
      row('Parking KLCC', 'maybank', '2026-10-01T09:00:00.000Z'),
      row('Parking KLCC', 'wise', '2026-10-09T09:00:00.000Z'),
    ];
    expect(lastWalletForMerchant('Parking KLCC', rows, wallets)).toBe('maybank');
  });

  it('suggests nothing without a merchant or a match', () => {
    const rows = [row('Parking KLCC', 'maybank', '2026-10-01T09:00:00.000Z')];
    expect(lastWalletForMerchant(null, rows, wallets)).toBeNull();
    expect(lastWalletForMerchant('Shopee', rows, wallets)).toBeNull();
  });
});

describe('the default wallet and currency of a proposal', () => {
  const wallets = [
    { id: 'a', name: 'Cash', currency: 'MYR' },
    { id: 'b', name: 'Maybank', currency: 'USD' },
  ];
  const proposal = (fields: Record<string, unknown>) => fields as unknown as CreateProposedTransaction;

  it('keeps a stored default only while its wallet exists', () => {
    expect(resolveDefaultWalletId(wallets, 'a')).toBe('a');
    expect(resolveDefaultWalletId(wallets, 'missing')).toBeNull();
    expect(resolveDefaultWalletId(wallets, null)).toBeNull();
  });

  it('fills an unset wallet with the default, when the default is one of the candidates', () => {
    expect(applyDefaultWallet(proposal({ walletId: 'b', amount: 10 }), wallets, 'a').walletId).toBe('b');
    expect(applyDefaultWallet(proposal({ walletId: null, amount: 10 }), wallets, 'a').walletId).toBe('a');
    expect(applyDefaultWallet(proposal({ walletId: null, amount: 10 }), [{ id: 'b' }], 'a').walletId).toBeNull();
    expect(applyDefaultWallet(proposal({ walletId: null, amount: 10 }), wallets, null).walletId).toBeNull();
    expect(applyWalletCurrency(proposal({ walletId: 'b', currency: 'MYR' }), wallets).currency).toBe('USD');
  });

  it('puts typed text and receipts on the default wallet in its currency', () => {
    const text = finalizeProposalWallet(proposal({ walletId: null, currency: 'MYR', amount: 10.4 }), wallets, 'a');
    expect([text.walletId, text.currency]).toEqual(['a', 'MYR']);
    const receipt = finalizeProposalWallet(
      proposal({ walletId: 'b', walletHint: 'Maybank', currency: 'USD', amount: 42 }),
      wallets,
      'a',
      { forceDefaultWallet: true },
    );
    expect([receipt.walletId, receipt.walletHint, receipt.currency]).toEqual(['a', null, 'MYR']);
  });

  it("keeps a notification's own currency, and drops the default wallet when it disagrees", () => {
    const options = { currencyFromWallet: false };
    const mismatch = finalizeProposalWallet(proposal({ walletId: null, currency: 'SGD', amount: 5 }), wallets, 'a', options);
    expect([mismatch.walletId, mismatch.currency]).toEqual([null, 'SGD']);
    const match = finalizeProposalWallet(proposal({ walletId: null, currency: 'MYR', amount: 5 }), wallets, 'a', options);
    expect([match.walletId, match.currency]).toEqual(['a', 'MYR']);
  });

  it('shows the extracted currency over a wallet that disagrees, and preselects the default only when it agrees', () => {
    expect(displayCurrencyForProposal({ walletId: 'a', currency: 'SGD' }, wallets, 'a')).toBe('SGD');
    expect(displayCurrencyForProposal({ walletId: 'a', currency: 'MYR' }, wallets, 'a')).toBe('MYR');
    expect(resolveInitialWalletId({ walletId: null, currency: 'SGD' }, wallets, 'a')).toBeNull();
    expect(resolveInitialWalletId({ walletId: null, currency: 'MYR' }, wallets, 'a')).toBe('a');
  });

  it('reads "US$" as no currency, so the wallet\'s shows and the default wallet is kept', () => {
    expect(displayCurrencyForProposal({ walletId: 'a', currency: 'US$' }, wallets, 'a')).toBe('MYR');
    expect(resolveInitialWalletId({ walletId: null, currency: 'US$' }, wallets, 'a')).toBe('a');
    const kept = finalizeProposalWallet(proposal({ walletId: null, currency: 'US$', amount: 5 }), wallets, 'a', {
      currencyFromWallet: false,
    });
    expect(kept.walletId).toBe('a');
  });
});

