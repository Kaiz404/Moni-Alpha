import { describe, expect, it } from 'vitest';

import { createWalletSchema, walletFinish } from '../wallet';

describe('wallet finish', () => {
  it('reads an unknown stored finish as Soft', () => {
    expect(walletFinish('holo')).toBe('holo');
    expect(walletFinish('neon')).toBe('soft');
    expect(walletFinish(null)).toBe('soft');
  });

  it('takes only a finish this version knows on a new wallet', () => {
    const wallet = { name: 'Maybank', type: 'bank', color: '#8C5CF3', icon: 'bank' };
    expect(createWalletSchema.safeParse({ ...wallet, finish: 'holo' }).success).toBe(true);
    expect(createWalletSchema.safeParse({ ...wallet, finish: 'neon' }).success).toBe(false);
  });
});
