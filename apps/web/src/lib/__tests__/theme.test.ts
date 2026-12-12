import { describe, expect, it } from 'vitest';
import { parseThemePref, resolveTheme, THEME_SCRIPT } from '../theme';

/** The `data-theme` the before-paint script leaves on <html>, or undefined when it leaves the media query in charge. */
function themeBeforePaint(stored: string | null, refuse = false): string | undefined {
  const dataset: Record<string, string> = {};
  const localStorage = {
    getItem: (key: string) => {
      if (refuse) throw new Error('SecurityError');
      return key === 'moni-theme' ? stored : null;
    },
  };
  new Function('localStorage', 'document', THEME_SCRIPT)(localStorage, { documentElement: { dataset } });
  return dataset.theme;
}

describe('theme preference', () => {
  it.each([
    [null, 'light', 'light'],
    [null, 'dark', 'dark'],
    ['system', 'dark', 'dark'],
    ['light', 'dark', 'light'],
    ['dark', 'light', 'dark'],
    ['sepia', 'dark', 'dark'],
  ] as const)('stored %p in a %s browser shows %s', (stored, system, shown) => {
    expect(resolveTheme(parseThemePref(stored), system)).toBe(shown);
  });

  it('reads nothing stored, or anything unknown, as system', () => {
    expect(parseThemePref(null)).toBe('system');
    expect(parseThemePref('sepia')).toBe('system');
    expect(parseThemePref('light')).toBe('light');
    expect(parseThemePref('dark')).toBe('dark');
  });

  it('pins only a picked light or dark before paint, leaving the rest to the media query', () => {
    expect(themeBeforePaint(null)).toBeUndefined();
    expect(themeBeforePaint('system')).toBeUndefined();
    expect(themeBeforePaint('sepia')).toBeUndefined();
    expect(themeBeforePaint(null, true)).toBeUndefined();
    expect(themeBeforePaint('light')).toBe('light');
    expect(themeBeforePaint('dark')).toBe('dark');
  });
});
