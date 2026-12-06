import { walletFinish } from '@repo/design';
import { describe, expect, it } from 'vitest';
import { FIELD_THEME_SCRIPT, MOVING_BACKGROUNDS, STILL_BACKGROUNDS, fieldThemeAttribute, fieldThemeCss, parseFieldBackground, parseFieldTheme } from '../customise';

function runScript(stored: Record<string, string>, refuse = false) {
  const dataset: Record<string, string> = {};
  const localStorage = {
    getItem: (key: string) => {
      if (refuse) throw new Error('SecurityError');
      return stored[key] ?? null;
    },
  };
  new Function('localStorage', 'document', FIELD_THEME_SCRIPT)(localStorage, { documentElement: { dataset } });
  return dataset;
}

describe('Appearance preferences', () => {
  it('reads back a saved theme and background', () => {
    expect(parseFieldTheme('plum')).toBe('plum');
    expect(parseFieldBackground('aurora')).toBe('aurora');
  });

  it('falls back to Mint and Grain for nothing saved or anything it does not know', () => {
    expect(parseFieldTheme(null)).toBe('mint');
    expect(parseFieldTheme('neon')).toBe('mint');
    expect(parseFieldBackground(null)).toBe('grain');
    expect(parseFieldBackground('sparkles')).toBe('grain');
  });

  it('leaves Mint to tokens.css and marks every other theme on the page', () => {
    expect(fieldThemeAttribute('mint')).toBeNull();
    expect(fieldThemeAttribute('clay')).toBe('clay');
  });

  it('sets the saved theme before paint, and nothing for Mint, an unknown id or refused storage', () => {
    expect(runScript({ 'moni-field-theme': 'berry' })).toEqual({ fieldTheme: 'berry' });
    expect(runScript({ 'moni-field-theme': 'mint' })).toEqual({});
    expect(runScript({ 'moni-field-theme': 'neon' })).toEqual({});
    expect(runScript({}, true)).toEqual({});
  });

  it('writes each theme for light, dark and the system setting, with Mint left as it is', () => {
    const css = fieldThemeCss();
    expect(css).toContain("html[data-field-theme='peach'] { --color-field-top: #f7c9a6;");
    expect(css).toContain("html[data-field-theme='peach'][data-theme='dark'] { --color-field-top: #7e4526;");
    expect(css).toContain("@media (prefers-color-scheme: dark) { html[data-field-theme='peach']:not([data-theme='light'])");
    expect(css).not.toContain("data-field-theme='mint'");
    expect(css).toContain('--color-field-line: #9f7d64;');
  });

  it('lists nine still backgrounds and seven moving ones', () => {
    expect(STILL_BACKGROUNDS).toEqual(['plain', 'grain', 'linen', 'contour', 'reeded', 'halftone', 'burst', 'rings', 'mesh']);
    expect(MOVING_BACKGROUNDS).toEqual(['waves', 'ripples', 'leaves', 'lava', 'aurora', 'shine', 'stars']);
  });
});

describe('Wallet finish', () => {
  it('draws a finish the app does not know, or none at all, as Soft', () => {
    expect(walletFinish('holo')).toBe('holo');
    expect(walletFinish('chrome')).toBe('soft');
    expect(walletFinish(null)).toBe('soft');
    expect(walletFinish(undefined)).toBe('soft');
  });
});
