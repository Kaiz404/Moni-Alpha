import { describe, expect, it } from 'vitest';

import { loadStateOf } from '../load-state';

describe('loadStateOf, wallets first and then transactions', () => {
  it('waits while a table holding nothing is out, though the other landed (#259)', () => {
    expect(loadStateOf([{ pull: 'out', rows: 0 }, { pull: 'landed', rows: 12 }])).toBe('loading');
    expect(loadStateOf([{ pull: 'unanswered', rows: 0 }, { pull: 'landed', rows: 12 }])).toBe('loading');
  });

  it('opens offline with wallets saved and no spending', () => {
    expect(loadStateOf([{ pull: 'out', rows: 2 }, { pull: 'unanswered', rows: 0 }])).toBe('ready');
    expect(loadStateOf([{ pull: 'out', rows: 2 }, { pull: 'out', rows: 0 }])).toBe('loading');
  });

  it('waits on a first sign-in whose transactions are still coming, rather than draw opening balances', () => {
    expect(loadStateOf([{ pull: 'landed', rows: 3 }, { pull: 'out', rows: 0 }])).toBe('loading');
  });

  it('says it failed on a first sign-in whose pull is lost, rather than wait for ever (M5)', () => {
    expect(loadStateOf([{ pull: 'landed', rows: 3 }, { pull: 'lost', rows: 0 }])).toBe('failed');
    expect(loadStateOf([{ pull: 'lost', rows: 0 }, { pull: 'landed', rows: 12 }])).toBe('failed');
  });

  it('says it failed when a refused table holds nothing, and not when it holds rows', () => {
    expect(loadStateOf([{ pull: 'refused', rows: 0 }, { pull: 'landed', rows: 12 }])).toBe('failed');
    expect(loadStateOf([{ pull: 'refused', rows: 2 }, { pull: 'landed', rows: 12 }])).toBe('ready');
  });

  it('says empty only once every table landed with nothing', () => {
    expect(loadStateOf([{ pull: 'landed', rows: 0 }, { pull: 'landed', rows: 0 }])).toBe('empty');
    expect(loadStateOf([{ pull: 'landed', rows: 1 }, { pull: 'landed', rows: 0 }])).toBe('ready');
  });
});
