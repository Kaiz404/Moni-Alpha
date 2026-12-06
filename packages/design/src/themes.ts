/**
 * User customisation (canvas page Customisation, boards CU-C2, CU-Themes, CU-Textures, CU-Wallets;
 * owner, 6 Dec 2026). A theme recolours Home's field and the accent (the + button and other mint-key
 * marks); category colours, the sheets and the cards never change. A background is the texture
 * drawn on Home's field. A finish is drawn on a wallet's card over its own colour. Values come from
 * ~/.local/share/moni-canvas/custom-r1/gen.py, which checks every theme's text against its field.
 */

export const themeIds = ['mint', 'moss', 'graphite', 'clay', 'berry', 'plum', 'peach', 'oat'] as const;
export type ThemeId = (typeof themeIds)[number];
export const DEFAULT_THEME: ThemeId = 'mint';

/** One theme in one mode. `key` fills the + button and other accent marks; `onKey` is its glyph. */
export type ThemeColors = {
  fieldTop: string;
  fieldBottom: string;
  onField: string;
  onField2: string;
  fieldGrainLight: string;
  fieldGrainDark: string;
  key: string;
  onKey: string;
};

export type Theme = { id: ThemeId; name: string; light: ThemeColors; dark: ThemeColors };

const c = (
  fieldTop: string,
  fieldBottom: string,
  onField: string,
  onField2: string,
  key: string,
  onKey: string,
  fieldGrainLight: string,
  fieldGrainDark: string,
): ThemeColors => ({ fieldTop, fieldBottom, onField, onField2, key, onKey, fieldGrainLight, fieldGrainDark });

export const themes: Record<ThemeId, Theme> = {
  mint: {
    id: 'mint',
    name: 'Mint',
    light: c('#2a724e', '#236444', '#fffdf8', '#c4dfcf', '#8ecf9d', '#17181a', '#9dbcad', '#133624'),
    dark: c('#23553c', '#1b4631', '#f6f3ed', '#aec4b5', '#66d68a', '#0b2416', '#9aafa5', '#10271b'),
  },
  moss: {
    id: 'moss',
    name: 'Moss',
    light: c('#56642a', '#47531f', '#fffdf8', '#dce3bc', '#c9d77a', '#17181a', '#afb69c', '#272e12'),
    dark: c('#3c461c', '#1a1e0c', '#f6f3ed', '#c7d0a0', '#b8c860', '#17181a', '#a0a395', '#16190a'),
  },
  graphite: {
    id: 'graphite',
    name: 'Graphite',
    light: c('#2e2f33', '#1f2023', '#fffdf8', '#bdb8ad', '#c8e66a', '#17181a', '#9d9ea0', '#131416'),
    dark: c('#232427', '#101112', '#f6f3ed', '#afa99d', '#bfe05a', '#17181a', '#989899', '#0d0d0e'),
  },
  clay: {
    id: 'clay',
    name: 'Clay',
    light: c('#a4532f', '#8c4425', '#fffdf8', '#f6d9c8', '#f5be98', '#17181a', '#d1ae9f', '#4c2615'),
    dark: c('#7a3a1f', '#33180c', '#f6f3ed', '#ebc4ae', '#f0a97c', '#17181a', '#b39f96', '#2b140b'),
  },
  berry: {
    id: 'berry',
    name: 'Berry',
    light: c('#8e3158', '#782747', '#fffdf8', '#f6ccdc', '#f4a7c3', '#17181a', '#c7a0b0', '#421628'),
    dark: c('#682140', '#2c0e1b', '#f6f3ed', '#ebb6ca', '#f08fb4', '#17181a', '#ae97a1', '#250c17'),
  },
  plum: {
    id: 'plum',
    name: 'Plum',
    light: c('#5b3f8e', '#4b3277', '#fffdf8', '#dcd0f4', '#c9b6f0', '#17181a', '#b2a5c7', '#2a1c41'),
    dark: c('#45306d', '#1c132e', '#f6f3ed', '#c9bae9', '#b79df0', '#17181a', '#a29caf', '#181127'),
  },
  peach: {
    id: 'peach',
    name: 'Peach',
    light: c('#f7c9a6', '#f1b68e', '#17181a', '#6a3a1d', '#a4532f', '#fffdf8', '#fcece1', '#9f7d64'),
    dark: c('#7e4526', '#341b0d', '#f6f3ed', '#ebc4ae', '#f5be98', '#17181a', '#b4a298', '#2c180d'),
  },
  oat: {
    id: 'oat',
    name: 'Oat',
    light: c('#e8dec9', '#dccfb4', '#17181a', '#5e5340', '#17181a', '#fffdf8', '#f6f3ec', '#938b7c'),
    dark: c('#4a4234', '#1c1914', '#f6f3ed', '#d7cdb9', '#e8dec9', '#17181a', '#a3a19c', '#1a1712'),
  },
};

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (themeIds as readonly string[]).includes(value);
}

/** Home field backgrounds: still ones, then moving ones. A moving one holds still under reduced motion. */
export const backgroundIds = [
  'plain',
  'grain',
  'linen',
  'contour',
  'reeded',
  'halftone',
  'burst',
  'rings',
  'mesh',
  'waves',
  'ripples',
  'leaves',
  'lava',
  'aurora',
  'shine',
  'stars',
] as const;
export type BackgroundId = (typeof backgroundIds)[number];
export const DEFAULT_BACKGROUND: BackgroundId = 'grain';

export const backgrounds: Record<BackgroundId, { name: string; moving: boolean }> = {
  plain: { name: 'Plain', moving: false },
  grain: { name: 'Grain', moving: false },
  linen: { name: 'Linen', moving: false },
  contour: { name: 'Contour', moving: false },
  reeded: { name: 'Reeded', moving: false },
  halftone: { name: 'Halftone', moving: false },
  burst: { name: 'Burst', moving: false },
  rings: { name: 'Rings', moving: false },
  mesh: { name: 'Mesh', moving: false },
  waves: { name: 'Waves', moving: true },
  ripples: { name: 'Ripples', moving: true },
  leaves: { name: 'Leaves', moving: true },
  lava: { name: 'Lava', moving: true },
  aurora: { name: 'Aurora', moving: true },
  shine: { name: 'Shine', moving: true },
  stars: { name: 'Stars', moving: true },
};

export function isBackgroundId(value: unknown): value is BackgroundId {
  return typeof value === 'string' && (backgroundIds as readonly string[]).includes(value);
}

/** Wallet card finishes, set on Edit wallet only. Soft is the card as it was: two blobs. */
export const walletFinishIds = ['soft', 'plain', 'glow', 'grain', 'stripes', 'dots', 'shine', 'holo'] as const;
export type WalletFinish = (typeof walletFinishIds)[number];
export const DEFAULT_WALLET_FINISH: WalletFinish = 'soft';

export const walletFinishes: Record<WalletFinish, { name: string; moving: boolean }> = {
  soft: { name: 'Soft', moving: false },
  plain: { name: 'Plain', moving: false },
  glow: { name: 'Glow', moving: false },
  grain: { name: 'Grain', moving: false },
  stripes: { name: 'Stripes', moving: false },
  dots: { name: 'Dots', moving: false },
  shine: { name: 'Shine', moving: true },
  holo: { name: 'Holo', moving: true },
};

/** A stored finish the app doesn't know yet (a newer client wrote it) draws as Soft. */
export function walletFinish(value: unknown): WalletFinish {
  return typeof value === 'string' && (walletFinishIds as readonly string[]).includes(value) ? (value as WalletFinish) : DEFAULT_WALLET_FINISH;
}
