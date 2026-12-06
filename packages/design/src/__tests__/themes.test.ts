import { describe, expect, it } from 'vitest';

import { darkColors, lightColors } from '../colors';
import { themeIds, themes, walletFinish } from '../themes';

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

  it('reads an unknown stored finish as Soft', () => {
    expect(walletFinish('holo')).toBe('holo');
    expect(walletFinish('neon')).toBe('soft');
    expect(walletFinish(null)).toBe('soft');
  });
});
