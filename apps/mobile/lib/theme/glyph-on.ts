const DARK_GLYPH = '#17181A';
const LIGHT_GLYPH = '#F6F3ED';

function channel(v: number) {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance of a #RRGGBB colour. */
export function luminance(hex: string) {
  const n = parseInt(hex.slice(1, 7), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** The glyph colour for a stored category or wallet colour: light on dark fills, near-black otherwise. */
export function glyphOn(hex: string) {
  return luminance(hex) < 0.2 ? LIGHT_GLYPH : DARK_GLYPH;
}

/** Whether a glyph's line is the near-black one, which takes a Paper second tone on a colour. */
export function isDarkGlyph(line: string) {
  return line === DARK_GLYPH;
}

/** A #RRGGBB colour at `opacity`, for fills drawn over the Mint field. */
export function withAlpha(hex: string, opacity: number) {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${opacity})`;
}

/** `from` moved `by` (0 to 1) of the way to `to`, both #RRGGBB, as #rrggbb. */
export function mixHex(from: string, to: string, by: number) {
  const a = parseInt(from.slice(1, 7), 16);
  const b = parseInt(to.slice(1, 7), 16);
  return `#${[16, 8, 0]
    .map((shift) => {
      const x = (a >> shift) & 255;
      const y = (b >> shift) & 255;
      return Math.round(x + (y - x) * by)
        .toString(16)
        .padStart(2, '0');
    })
    .join('')}`;
}
