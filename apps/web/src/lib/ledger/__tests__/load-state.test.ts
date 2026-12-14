import type { TableRead } from '@repo/core';
import { describe, expect, it } from 'vitest';

import { loadState } from '../load-state';
import type { LedgerPart } from '../use-ledger';

const out: TableRead = { pull: 'out', rows: 0 };
const ledger = (loaded: boolean, reads: Partial<Record<LedgerPart, TableRead>> = {}) => ({
  loaded,
  reads: { wallets: out, transactions: out, captures: out, ...reads },
});

describe('loadState', () => {
  it('draws blocks while the first pull is out, even when nothing has arrived', () => {
    expect(loadState(ledger(false), ['transactions'], true)).toBe('loading');
    expect(loadState(ledger(false), ['transactions'], false)).toBe('loading');
  });

  it('says empty only once the pull landed with nothing', () => {
    const landed = ledger(true, { transactions: { pull: 'landed', rows: 0 } });
    expect(loadState(landed, ['transactions'], true)).toBe('empty');
    expect(loadState(landed, ['transactions'], false)).toBe('ready');
  });

  it('says it failed when a table it reads was refused with nothing in hand, never empty or loading', () => {
    expect(loadState(ledger(true, { wallets: { pull: 'refused', rows: 0 } }), ['wallets'], true)).toBe('failed');
    expect(loadState(ledger(false, { captures: { pull: 'refused', rows: 0 } }), ['transactions', 'captures'], true)).toBe('failed');
  });

  it("ignores a failed table the card doesn't read", () => {
    const walletsRefused = ledger(true, { wallets: { pull: 'refused', rows: 0 }, transactions: { pull: 'landed', rows: 3 } });
    expect(loadState(walletsRefused, ['transactions'], false)).toBe('ready');
    expect(loadState(walletsRefused, [], true)).toBe('empty');
  });

  it('keeps its blocks while a pull with no answer has brought nothing, and draws the wallets it holds', () => {
    const unanswered: TableRead = { pull: 'unanswered', rows: 0 };
    expect(loadState(ledger(false, { transactions: unanswered }), ['transactions'], true)).toBe('loading');
    const walletsHeld = ledger(true, { wallets: { pull: 'landed', rows: 2 }, transactions: unanswered });
    expect(loadState(walletsHeld, ['wallets', 'transactions'], false)).toBe('ready');
    expect(loadState(walletsHeld, ['transactions', 'wallets'], false)).toBe('loading');
  });
});
