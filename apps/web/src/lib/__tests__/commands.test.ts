import { describe, expect, it } from 'vitest';
import { buildCommands, filterCommands } from '../commands';

const titles = (query: string, resolvedTheme: 'light' | 'dark' = 'light') =>
  filterCommands(buildCommands({ resolvedTheme }), query).map(({ group, items }) => [group, items.map((c) => c.title)]);

describe('filterCommands', () => {
  it('lists every place and action when nothing is typed', () => {
    expect(titles('')).toEqual([
      ['Go to', ['Home', 'Activity', 'Budget', 'Debts', 'Wallets', 'Map', 'Review', 'Settings']],
      ['Actions', ['Add a transaction', 'Ask Moni', 'Switch to dark mode', 'Appearance', 'Fold or open the sidebar', 'Keyboard shortcuts', 'Sign out']],
    ]);
  });

  it('matches titles and keywords without case', () => {
    expect(titles('BUD')).toEqual([['Go to', ['Budget']]]);
    expect(titles('theme')).toEqual([['Actions', ['Switch to dark mode', 'Appearance']]]);
    expect(titles('background')).toEqual([['Actions', ['Appearance']]]);
    expect(titles('appearance')).toEqual([['Actions', ['Appearance']]]);
    expect(titles('log out')).toEqual([['Actions', ['Sign out']]]);
  });

  it('needs every typed word', () => {
    expect(titles('add spend')).toEqual([['Actions', ['Add a transaction']]]);
    expect(titles('add debts')).toEqual([]);
  });

  it('keeps at most three rows a group while typing', () => {
    expect(titles('e')).toEqual([
      ['Go to', ['Home', 'Budget', 'Debts']],
      ['Actions', ['Add a transaction', 'Ask Moni', 'Switch to dark mode']],
    ]);
  });

  it('offers the other mode', () => {
    expect(titles('switch', 'dark')).toEqual([['Actions', ['Switch to light mode']]]);
  });

  it('finds nothing for words no row has', () => {
    expect(titles('klcc')).toEqual([]);
  });
});
