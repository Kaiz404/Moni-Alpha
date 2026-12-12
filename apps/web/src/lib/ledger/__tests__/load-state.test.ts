import { describe, expect, it } from 'vitest';
import { loadState } from '../load-state';

describe('loadState', () => {
  it('draws blocks while the first pull is out, even when nothing has arrived', () => {
    expect(loadState({ loaded: false, failed: [] }, ['transactions'], true)).toBe('loading');
    expect(loadState({ loaded: false, failed: [] }, ['transactions'], false)).toBe('loading');
  });

  it('says empty only once the pull landed with nothing', () => {
    expect(loadState({ loaded: true, failed: [] }, ['transactions'], true)).toBe('empty');
    expect(loadState({ loaded: true, failed: [] }, ['transactions'], false)).toBe('ready');
  });

  it('says it failed when a table it reads failed, never empty or loading', () => {
    expect(loadState({ loaded: true, failed: ['wallets'] }, ['wallets'], true)).toBe('failed');
    expect(loadState({ loaded: false, failed: ['captures'] }, ['transactions', 'captures'], true)).toBe('failed');
  });

  it("ignores a failed table the card doesn't read", () => {
    expect(loadState({ loaded: true, failed: ['wallets'] }, ['transactions'], false)).toBe('ready');
    expect(loadState({ loaded: true, failed: ['wallets'] }, [], true)).toBe('empty');
  });
});
