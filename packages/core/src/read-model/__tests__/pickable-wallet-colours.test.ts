import { describe, expect, it } from 'vitest';

import { PICKABLE_WALLET_COLOURS, pickedWalletColour } from '../wallet-list';

describe('the wallet colour picker', () => {
  it('offers each card look once', () => {
    const tints = PICKABLE_WALLET_COLOURS.map((colour) => colour.tint);
    expect(new Set(tints).size).toBe(tints.length);
    expect(PICKABLE_WALLET_COLOURS.map((colour) => colour.id)).not.toContain('midnight-mint');
  });

  it('rings Mint for a wallet saved as Mint shade, and a pickable colour as itself', () => {
    expect(pickedWalletColour('midnight-mint')).toBe('emerald-grain');
    expect(pickedWalletColour('violet-dusk')).toBe('violet-dusk');
  });
});
