import { useUniwind } from 'uniwind';
import { themes, type FieldTone } from '@repo/design';

import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { mixHex } from '@/lib/theme/glyph-on';
import { useHomeLook } from '@/lib/theme/home-look';

/** The width of the canvas boards' field; the phone lays every background out at it and scales to the screen. */
export const DESIGN_WIDTH = 390;

/** The colours a texture draws with, all from the field's own two ends (gen.py's `tones`). */
export type FieldTones = {
  top: string;
  bottom: string;
  mid: string;
  lt: string;
  dk: string;
  /** A pale field (Peach, Oat in light mode): Ink text, and marks drawn dark. */
  light: boolean;
  key: string;
  on: string;
};

function fieldTones(tokens: {
  fieldTop: string;
  fieldBottom: string;
  fieldGrainLight: string;
  fieldGrainDark: string;
  mintKey: string;
  onField: string;
}, pale: boolean): FieldTones {
  return {
    top: tokens.fieldTop,
    bottom: tokens.fieldBottom,
    mid: mixHex(tokens.fieldTop, tokens.fieldBottom, 0.5),
    lt: tokens.fieldGrainLight,
    dk: tokens.fieldGrainDark,
    light: pale,
    key: tokens.mintKey,
    on: tokens.onField,
  };
}

/** The field's tones in the chosen theme and the current mode. */
export function useFieldTones(): FieldTones {
  const tokens = useThemeTokens();
  const { theme } = useHomeLook();
  const mode = useUniwind().theme === 'dark' ? 'dark' : 'light';
  return fieldTones(tokens, themes[theme][mode].pale);
}

/** A spec tone as a #rrggbb colour on this field. */
export function toneColour(tones: FieldTones, tone: FieldTone): string {
  switch (tone) {
    case 'line':
      return tones.light ? tones.dk : tones.lt;
    case 'keyTop':
      return mixHex(tones.top, tones.key, 0.55);
    case 'keyLight':
      return mixHex(tones.key, '#ffffff', 0.4);
    default:
      return tones[tone];
  }
}
