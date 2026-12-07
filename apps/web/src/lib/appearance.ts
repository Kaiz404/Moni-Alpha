import {
  DEFAULT_BACKGROUND,
  DEFAULT_THEME,
  backgroundIds,
  backgrounds,
  isBackgroundId,
  isThemeId,
  themeCssVariables,
  themeIds,
  type BackgroundId,
  type ThemeId,
} from '@repo/design';

/**
 * Appearance (canvas page Customisation, board CU-Web): a theme recolours Home's field and the accent key,
 * a background textures the field. Both live in this browser only, like light and dark.
 */
export const FIELD_THEME_KEY = 'moni-field-theme';
export const FIELD_BACKGROUND_KEY = 'moni-field-background';

export type Appearance = { theme: ThemeId; background: BackgroundId };
export const DEFAULT_APPEARANCE: Appearance = { theme: DEFAULT_THEME, background: DEFAULT_BACKGROUND };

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

/** tokens.css already holds Mint; it lacks only the two tones the field's textures derive. */
const MINT_EXTRAS = ['--color-field-line', '--color-field-mid'];

function declarations(id: ThemeId, mode: 'light' | 'dark'): string {
  return Object.entries(themeCssVariables(id, mode))
    .filter(([name]) => id !== DEFAULT_THEME || MINT_EXTRAS.includes(name))
    .map(([name, value]) => `${name}: ${value};`)
    .join(' ');
}

/** Light on `at`, dark under `[data-theme='dark']` or the system setting, the way tokens.css itself switches. */
function bothModes(at: string, id: ThemeId): string {
  const dark = declarations(id, 'dark');
  return [
    `${at} { ${declarations(id, 'light')} }`,
    `${at}[data-theme='dark'] { ${dark} }`,
    `@media (prefers-color-scheme: dark) { ${at}:not([data-theme='light']) { ${dark} } }`,
  ].join('\n');
}

/** Every theme as CSS variables over tokens.css, from @repo/design's themeCssVariables. */
export function fieldThemeCss(): string {
  const others = themeIds.filter((id) => id !== DEFAULT_THEME).map((id) => bothModes(`html[data-field-theme='${id}']`, id));
  return [bothModes('html', DEFAULT_THEME), ...others].join('\n');
}

/** One list, the still backgrounds first and the moving ones last, as the phone's single row. */
export const BACKGROUND_ROW = [...backgroundIds.filter((id) => !backgrounds[id].moving), ...backgroundIds.filter((id) => backgrounds[id].moving)];
