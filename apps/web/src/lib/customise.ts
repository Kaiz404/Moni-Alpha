import {
  DEFAULT_BACKGROUND,
  DEFAULT_THEME,
  backgroundIds,
  backgrounds,
  isBackgroundId,
  isThemeId,
  themeIds,
  themes,
  type BackgroundId,
  type ThemeColors,
  type ThemeId,
} from '@repo/design';

/**
 * Appearance (canvas page Customisation, board CU-Web): a theme recolours Home's field and the accent key,
 * a background textures the field. Both live in this browser only, like light and dark.
 */
export const FIELD_THEME_KEY = 'moni-field-theme';
export const FIELD_BACKGROUND_KEY = 'moni-field-background';

export function parseFieldTheme(value: string | null): ThemeId {
  return isThemeId(value) ? value : DEFAULT_THEME;
}

export function parseFieldBackground(value: string | null): BackgroundId {
  return isBackgroundId(value) ? value : DEFAULT_BACKGROUND;
}

/** Mint is tokens.css as it is, so the default page carries no attribute. */
export function fieldThemeAttribute(id: ThemeId): ThemeId | null {
  return id === DEFAULT_THEME ? null : id;
}

/** Runs before first paint with THEME_SCRIPT, so a saved theme never flashes Mint. Mirrors fieldThemeAttribute. */
export const FIELD_THEME_SCRIPT = `try{var f=localStorage.getItem('${FIELD_THEME_KEY}');if(${JSON.stringify(themeIds.filter((id) => id !== DEFAULT_THEME))}.indexOf(f)>=0)document.documentElement.dataset.fieldTheme=f}catch(e){}`;

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** Line textures draw in the field's dark tone on a pale field (Peach, Oat) and its light tone elsewhere. */
function lineTone(colors: ThemeColors): string {
  return luminance(colors.onField) < 0.2 ? colors.fieldGrainDark : colors.fieldGrainLight;
}

function themeVars(id: ThemeId, colors: ThemeColors): string {
  const vars: [string, string][] = [
    ['field-top', colors.fieldTop],
    ['field-bottom', colors.fieldBottom],
    ['on-field', colors.onField],
    ['on-field-2', colors.onField2],
    ['field-grain-light', colors.fieldGrainLight],
    ['field-grain-dark', colors.fieldGrainDark],
    ['field-line', lineTone(colors)],
    ['mint-key', colors.key],
    ['on-mint-key', colors.onKey],
  ];
  const lines = vars.map(([name, value]) => `--color-${name}: ${value};`);
  if (id !== DEFAULT_THEME) lines.push('--color-mint-key-pressed: color-mix(in srgb, var(--color-mint-key) 88%, black);');
  return lines.join(' ');
}

/**
 * Every theme as CSS variables over tokens.css: light on `[data-field-theme]`, dark under `[data-theme='dark']`
 * or the system setting, the way tokens.css itself switches. Values come from @repo/design.
 */
export function fieldThemeCss(): string {
  const base = 'html { --color-field-line: var(--color-field-grain-light); --color-field-mid: color-mix(in srgb, var(--color-field-top), var(--color-field-bottom)); }';
  const rules = themeIds
    .filter((id) => id !== DEFAULT_THEME)
    .map((id) => {
      const at = `html[data-field-theme='${id}']`;
      const dark = themeVars(id, themes[id].dark);
      return [
        `${at} { ${themeVars(id, themes[id].light)} }`,
        `${at}[data-theme='dark'] { ${dark} }`,
        `@media (prefers-color-scheme: dark) { ${at}:not([data-theme='light']) { ${dark} } }`,
      ].join('\n');
    });
  return [base, ...rules].join('\n');
}

export const STILL_BACKGROUNDS = backgroundIds.filter((id) => !backgrounds[id].moving);
export const MOVING_BACKGROUNDS = backgroundIds.filter((id) => backgrounds[id].moving);
