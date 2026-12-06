import { pingPong, type MotionSpec } from './motion';

/**
 * What a wallet finish draws over the wallet's colour, the one spec the phone and the web draw from
 * (canvas CU-Wallets, ~/.local/share/moni-canvas/custom-r1/gen.py `finish_layer` and gen2.py).
 * Sizes are for the 148 by 96 Home card; a pattern scales with the finish's width, with a floor and a cap.
 */
export const WALLET_CARD = { width: 148, height: 96 } as const;

/** Soft's two blobs in the card's box: White at 42% top right, Black at 12% bottom right. */
export const walletBlobs = {
  light: { d: 'M92,-18 C122,-26 162,-6 158,30 C155,58 128,62 112,50 C96,38 70,40 66,18 C63,2 74,-12 92,-18 Z', color: '#ffffff', opacity: 0.42 },
  dark: { d: 'M108,70 C126,58 160,64 162,88 C164,112 132,118 112,110 C94,103 92,80 108,70 Z', color: '#000000', opacity: 0.12 },
} as const;

/** Patterns scale with a finish's width up to the phone's widest, a wallet page's 390 band. */
export const PATTERN_MAX_WIDTH = 390;
const patternScale = (width: number) => Math.min(width, PATTERN_MAX_WIDTH) / WALLET_CARD.width;

/** Stripes: pale bands at 135°, `band` wide on the card with a gap `gap` wider, never under `min`. */
export const stripes = { band: 9, min: 8, gap: 4 } as const;
export function stripeBand(width: number) {
  return Math.max(stripes.min, Math.round(patternScale(width) * stripes.band));
}

/** Dots: an Ink dot grid `grid` apart on the card, never under `min`. */
export const dots = { grid: 11, min: 10 } as const;
export function dotGrid(width: number) {
  return Math.max(dots.min, Math.round(patternScale(width) * dots.grid));
}

/** Holo: the catalogue's Pink, Lemon, Mint, Sky and Lilac, back to Pink, at 115° over a box three times the card, sliding across it. */
export const holo = {
  stops: ['#fc7aaf', '#fadc35', '#7cd76c', '#68cbfb', '#9a76f8', '#fc7aaf'],
  angle: 115,
  size: 3,
  opacity: 0.9,
  motion: pingPong(6),
} as const;

const SWEEP_MOTION: MotionSpec = { kind: 'loop', period: 5, delay: 0, ease: [0.45, 0, 0.2, 1], active: 0.4, rest: 0 };

/**
 * Shine: Soft's blobs, and a light streak `max(28, 28%)` of the card wide, skewed -20°, crossing from
 * -160% to 260% of its own width in the first 40% of every 5 s (gen2.py `csweep`).
 */
export const cardSweep = {
  share: 0.28,
  min: 28,
  skew: -20,
  peak: 0.55,
  from: -1.6,
  to: 2.6,
  motion: SWEEP_MOTION,
} as const;

export function streakWidth(width: number) {
  return Math.max(cardSweep.min, Math.round(width * cardSweep.share));
}
