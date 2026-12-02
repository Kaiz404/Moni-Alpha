import type { CategoryIconName, noCategoryIcon } from '@repo/types';

/**
 * What a category bubble draws when its transaction has no category icon of its own: the "?" of no
 * category, the split's Other, the type arrows, a bill, a balance correction, and any icon this build
 * doesn't know.
 */
type StandInIconName =
  | typeof noCategoryIcon
  | 'shape-outline'
  | 'dots-horizontal'
  | 'arrow-up'
  | 'arrow-down'
  | 'swap-horizontal'
  | 'repeat'
  | 'scale-balance';

export type CategoryGlyphName = CategoryIconName | StandInIconName;

/** Each icon name a category row stores (an MDI name, under a database check) and the Phosphor icon it draws. */
export const categoryGlyphs = {
  'home-variant': 'house',
  'silverware-fork-knife': 'bowl-food',
  coffee: 'coffee',
  shopping: 'shopping-bag',
  'tshirt-crew': 't-shirt',
  car: 'car',
  train: 'train',
  airplane: 'airplane-tilt',
  briefcase: 'briefcase',
  school: 'graduation-cap',
  'book-open-page-variant': 'book-open',
  'heart-pulse': 'first-aid-kit',
  pill: 'pill',
  'movie-open': 'film-slate',
  'gamepad-variant-outline': 'game-controller',
  music: 'music-notes',
  cellphone: 'device-mobile',
  wifi: 'wifi-medium',
  'gift-outline': 'gift',
  'hand-coin': 'hand-coins',
  'credit-card-outline': 'credit-card',
  'package-variant': 'package',
  cash: 'money',
  laptop: 'laptop',
  'chart-line': 'chart-line-up',
  'cash-plus': 'coins',
  'shield-check': 'shield-check',
  'boom-gate': 'barricade',
  'wallet-plus': 'wallet',
  cart: 'shopping-cart',
  'lightning-bolt': 'lightning',
  'gas-station': 'gas-pump',
  spa: 'flower-lotus',
  'account-group': 'users-three',
  dumbbell: 'barbell',
  'help-circle-outline': 'question',
  'shape-outline': 'shapes',
  'dots-horizontal': 'dots-three-circle',
  'arrow-up': 'arrow-up',
  'arrow-down': 'arrow-down',
  'swap-horizontal': 'arrows-left-right',
  repeat: 'repeat',
  'scale-balance': 'scales',
} as const satisfies Record<CategoryGlyphName, string>;

/** A duotone glyph's two layers, in a 256 square: the second tone's fill and the line over it. */
export type DuotoneGlyph = { tone: string; line: string };
