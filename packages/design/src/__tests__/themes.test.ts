import { describe, expect, it } from 'vitest';

import { darkColors, lightColors } from '../colors';
import { themeCssVariables, themeIds, themes } from '../themes';

function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

describe('themes', () => {
  it('Mint is the field and accent the app already ships', () => {
    expect(themes.mint.light.fieldTop).toBe(lightColors['field-top']);
    expect(themes.mint.dark.fieldBottom).toBe(darkColors['field-bottom']);
    expect(themes.mint.light.key).toBe(lightColors['mint-key']);
    expect(themes.mint.dark.onKey).toBe(darkColors['on-mint-key']);
    expect(themes.mint.light.keyPressed).toBe(lightColors['mint-key-pressed']);
    expect(themes.mint.dark.keyPressed).toBe(darkColors['mint-key-pressed']);
  });

  it.each(themeIds.flatMap((id) => (['light', 'dark'] as const).map((mode) => [id, mode] as const)))(
    '%s %s keeps field text at 4.5:1 and the + glyph at 3:1',
    (id, mode) => {
      const t = themes[id][mode];
      for (const stop of [t.fieldTop, t.fieldBottom]) expect(contrast(t.onField, stop)).toBeGreaterThanOrEqual(4.5);
      for (const stop of [t.fieldTop, t.fieldBottom]) expect(contrast(t.onField2, stop)).toBeGreaterThanOrEqual(3);
      expect(contrast(t.onKey, t.key)).toBeGreaterThanOrEqual(3);
    },
  );

  it('marks only light Peach and light Oat as pale fields', () => {
    const pale = themeIds.flatMap((id) => (['light', 'dark'] as const).filter((mode) => themes[id][mode].pale).map((mode) => `${id} ${mode}`));
    expect(pale).toEqual(['peach light', 'oat light']);
  });

  it("gives Mint today's token values, so the default look is unchanged", () => {
    expect(themeCssVariables('mint', 'light')).toEqual({
      '--color-field-top': '#2a724e',
      '--color-field-bottom': '#236444',
      '--color-field-mid': '#276b49',
      '--color-on-field': '#fffdf8',
      '--color-on-field-2': '#c4dfcf',
      '--color-field-grain-light': '#9dbcad',
      '--color-field-grain-dark': '#133624',
      '--color-field-line': '#9dbcad',
      '--color-mint-key': '#8ecf9d',
      '--color-on-mint-key': '#17181a',
      '--color-mint-key-pressed': '#7dc48d',
    });
    expect(themeCssVariables('mint', 'dark')['--color-mint-key-pressed']).toBe('#59c97d');
  });

  it("presses another theme's key 12% towards its glyph, and draws a pale field's lines dark", () => {
    expect(themeCssVariables('berry', 'light')['--color-mint-key-pressed']).toBe('#d996af');
    expect(themeCssVariables('peach', 'light')['--color-field-line']).toBe('#9f7d64');
    expect(themeCssVariables('peach', 'dark')['--color-field-line']).toBe('#b4a298');
  });
});
