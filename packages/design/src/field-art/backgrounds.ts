import type { BackgroundId } from '../themes';
import { pingPong, type MotionSpec } from './motion';
import { circlePath, f1, leafPaths, seeded, sinePath } from './shapes';

/**
 * Home's field backgrounds as plain data, the one spec the phone (Skia) and the web (SVG and CSS)
 * draw from. Ported from the Customisation canvas: ~/.local/share/moni-canvas/surface-r5/gen.py
 * (grain, linen, contour, waves, ripples, leaves) and custom-r1/gen2.py (the rest).
 *
 * `fieldArt(background, w, h)` lays a background out on a field `w` wide and `h` tall. The boards
 * draw a field 390 wide, and the phone always asks for that width (it scales the drawing to the
 * screen). The web asks for its real width, and a wide field follows one rule:
 *
 * - A mark keeps its size. Strokes, dots, blobs, beams, leaves and their motion never scale.
 * - Positions spread with the width: an x the boards place in the field scales by w / 390, a mark
 *   the boards pin to the right edge keeps its distance from it, and a leaf on the left keeps its x.
 * - Heights follow the field: a y the boards give for a 560-tall field scales by h / 560.
 * - Fills cover the area: halftone's grid, rings and wave lines reach the far edge, and stars grow in
 *   number with the area past 390 by 560.
 */

/** The colours a background draws with, all from the theme's field. */
export type FieldTone =
  /** The field's light and dark grain tones. */
  | 'lt'
  | 'dk'
  /** Halfway between the field's top and bottom. */
  | 'mid'
  /** The theme's key colour. */
  | 'key'
  /** A line on the field: the dark tone on a pale field, the light one otherwise. */
  | 'line'
  /** The field's text colour. */
  | 'on'
  /** The field's top mixed 55% of the way to the key. */
  | 'keyTop'
  /** The key mixed 40% of the way to white. */
  | 'keyLight';

/**
 * Fractal noise drawn as `tone`: alpha = clamp(`gain` × channel + `offset`) × `opacity`, where
 * `opacity` is the boards' own (the phone draws noise softer, see its renderer).
 */
export type NoiseLayer = {
  tone: 'lt' | 'dk';
  channel: 'r' | 'g';
  freqX: number;
  freqY: number;
  octaves: number;
  seed: number;
  gain: number;
  offset: number;
  opacity: number;
};

export type PathItem = { d: string; opacity: number; width?: number };
export type Dot = { x: number; y: number; r: number; opacity: number };

/** One layer of marks, drawn in order over the gradient. A layer with a `motion` moves. */
export type MarkLayer =
  /** Paths in one tone, stroked `stroke` wide (an item's `width` wins) or filled when it has none. A drift slides them all `dx` across. */
  | {
      kind: 'paths';
      tone: FieldTone;
      stroke?: number;
      round?: boolean;
      items: PathItem[];
      drift?: { dx: number; motion: MotionSpec };
    }
  /** Vertical flutes `width` wide, each a gradient across it; the whole fades down to `fade[1]`. */
  | {
      kind: 'reeds';
      width: number;
      stops: { at: number; tone: FieldTone; alpha: number }[];
      fade: readonly [number, number];
    }
  /** Filled dots. A twinkle draws them at full strength and runs the whole layer's opacity `from` → `to`. */
  | {
      kind: 'dots';
      tone: FieldTone;
      items: Dot[];
      twinkle?: { from: number; to: number; motion: MotionSpec };
    }
  /** Rings `r` wide and `stroke` thick that grow from `scale[0]` to `scale[1]` (the stroke with them) and fade `opacity[0]` → `opacity[1]`. */
  | {
      kind: 'ripples';
      tone: FieldTone;
      r: number;
      stroke: number;
      scale: readonly [number, number];
      opacity: readonly [number, number];
      items: { x: number; y: number; motion: MotionSpec }[];
    }
  /** Soft circles blurred `blur`; a moving one drifts `dx, dy` and grows by `grow` at the top of its pingPong. */
  | {
      kind: 'blobs';
      blur: number;
      grow: number;
      items: { x: number; y: number; r: number; tone: FieldTone; opacity: number; dx: number; dy: number; motion?: MotionSpec }[];
    }
  /**
   * Aurora's beams: rounded bars `w` by `h` from `x, y`, turned `rot` degrees about their top centre,
   * a gradient along them peaking at `peak` 35% down, blurred `blur`, the lot at `opacity`. Each sways
   * about the field's top centre between the `sway` poses as its motion runs 0 → 1.
   */
  | {
      kind: 'beams';
      blur: number;
      opacity: number;
      peak: number;
      sway: { x: readonly [number, number]; skew: readonly [number, number]; opacity: readonly [number, number] };
      items: { x: number; y: number; w: number; h: number; rot: number; tone: FieldTone; motion: MotionSpec }[];
    }
  /** Leaves at their base `x, y`, turned `angle` degrees, swaying `sway` degrees either side as their motion runs 0 → 1. */
  | {
      kind: 'leaves';
      veinTone: FieldTone;
      veinWidth: number;
      items: {
        x: number;
        y: number;
        angle: number;
        /** The blade's length from its base and its half width. */
        length: number;
        half: number;
        blade: string;
        veins: string;
        tone: FieldTone;
        opacity: number;
        sway: number;
        motion: MotionSpec;
      }[];
    }
  /** White streaks skewed `skew` degrees, `y` down and `height` tall, crossing from x `from` to `to` as their motion runs. */
  | {
      kind: 'sweep';
      y: number;
      height: number;
      skew: number;
      peak: number;
      from: number;
      to: number;
      items: { width: number; opacity: number; motion: MotionSpec }[];
    };

export type FieldArt = {
  /** How strongly the marks and the grain show over the gradient (gen2.py's OPACITY). */
  markOpacity: number;
  layers: MarkLayer[];
  /** Noise laid over the marks. */
  noise: NoiseLayer[];
};

type BackgroundSpec = {
  markOpacity: number;
  /** The grain laid over the marks, as a share of Grain's own (gen.py's `strength`). */
  grain: number;
  /** Noise of its own, under the grain. */
  noise?: NoiseLayer[];
  layers?: (w: number, h: number) => MarkLayer[];
};

const BOARD_WIDTH = 390;
const BOARD_HEIGHT = 560;

/** Grain's two layers, light then dark, at `share` of its own strength. */
function grainNoise(share: number): NoiseLayer[] {
  const base = { octaves: 2, gain: 3.2, offset: -1.45, opacity: 0.34 * share };
  return [
    { ...base, tone: 'lt', channel: 'r', freqX: 0.9, freqY: 0.9, seed: 3 },
    { ...base, tone: 'dk', channel: 'g', freqX: 0.75, freqY: 0.75, seed: 9 },
  ];
}

/** Linen's woven threads: long horizontal light fibres and vertical dark ones. */
const LINEN: NoiseLayer[] = [
  { tone: 'lt', channel: 'r', freqX: 0.006, freqY: 0.55, octaves: 3, seed: 4, gain: 2.6, offset: -1.15, opacity: 0.3 },
  { tone: 'dk', channel: 'r', freqX: 0.55, freqY: 0.006, octaves: 3, seed: 7, gain: 2.6, offset: -1.15, opacity: 0.28 },
];

/** Contour: three sets of wobbly closed lines, every fourth one bolder. */
function contour(w: number, h: number): MarkLayer[] {
  const sx = w / BOARD_WIDTH;
  const items: PathItem[] = [];
  for (const [cx, cy, n, ph] of [
    [330 * sx, 80, 9, 0.3],
    [40, (460 * h) / BOARD_HEIGHT, 8, 1.7],
    [215 * sx, (300 * h) / BOARD_HEIGHT, 4, 2.6],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const r0 = 18 + i * 24;
      let d = '';
      for (let st = 0; st < 73; st++) {
        const th = (st / 72) * 2 * Math.PI;
        const r = r0 * (1 + 0.13 * Math.sin(3 * th + ph + i * 0.18) + 0.07 * Math.sin(5 * th - ph * 2));
        d += `${d ? 'L' : 'M'}${f1(cx + r * Math.cos(th))},${f1(cy + r * 0.82 * Math.sin(th))} `;
      }
      const bold = i % 4 === 3;
      items.push({ d: `${d}Z`, width: bold ? 1.6 : 1, opacity: bold ? 0.26 : 0.16 });
    }
  }
  return [{ kind: 'paths', tone: 'lt', stroke: 1, items }];
}

/** Reeded: 15-wide flutes, light on the left edge and dark on the right. */
function reeded(): MarkLayer[] {
  return [
    {
      kind: 'reeds',
      width: 15,
      stops: [
        { at: 0, tone: 'lt', alpha: 0.55 },
        { at: 0.45, tone: 'mid', alpha: 0 },
        { at: 1, tone: 'dk', alpha: 0.65 },
      ],
      fade: [1, 0.35],
    },
  ];
}

/** Halftone: dots on a 13 grid that shrink away from the top right. */
function halftone(w: number, h: number): MarkLayer[] {
  const step = 13;
  let d = '';
  for (let j = 0; j <= Math.floor(h / step); j++) {
    for (let i = 0; i <= Math.ceil(w / step); i++) {
      const x = i * step + (j % 2 ? step / 2 : 0);
      const y = j * step;
      const dist = Math.hypot((w - x) / Math.max(w, BOARD_WIDTH), (y / h) * 0.9);
      const r = Math.max(0, 3.4 * (1 - dist / 1.05));
      if (r > 0.35) d += circlePath(x, y, r);
    }
  }
  return [{ kind: 'paths', tone: 'line', items: [{ d, opacity: 0.55 }] }];
}

/** Burst: 84 short strokes radiating from near the top right. */
function burst(w: number): MarkLayer[] {
  const rnd = seeded(7);
  const [cx, cy] = [w - 78, 92];
  let d = '';
  for (let i = 0; i < 84; i++) {
    const a = (i / 84) * 2 * Math.PI + (rnd() * 0.06 - 0.03);
    const r0 = 46 + rnd() * 70 + (i % 3) * 40;
    const ln = 12 + rnd() * 18;
    d += `M${f1(cx + r0 * Math.cos(a))},${f1(cy + r0 * Math.sin(a))} L${f1(cx + (r0 + ln) * Math.cos(a))},${f1(cy + (r0 + ln) * Math.sin(a))} `;
  }
  return [{ kind: 'paths', tone: 'lt', stroke: 5, round: true, items: [{ d, opacity: 0.32 }] }];
}

/** Rings: wide concentric bands around a point near the bottom left, out past the far corner. */
function rings(w: number, h: number): MarkLayer[] {
  let d = '';
  for (let r = 28; r < Math.hypot(w, h) + 34; r += 34) d += circlePath(36, h - 30, r);
  return [{ kind: 'paths', tone: 'line', stroke: 15, items: [{ d, opacity: 0.13 }] }];
}

/** Mesh and Lava: four soft blobs; Lava's drift and grow. */
function blobs(w: number, moving: boolean): MarkLayer[] {
  const sx = w / BOARD_WIDTH;
  const spec: [number, number, number, FieldTone, number, number, number, number][] = [
    [318 * sx, 84, 150, 'keyTop', 0.75, -40, 50, 13],
    [54, 250, 170, 'lt', 0.45, 60, -30, 17],
    [240 * sx, 420, 160, 'dk', 0.6, -50, -40, 15],
    [w + 2, 300, 100, 'key', 0.4, -30, 40, 11],
  ];
  return [
    {
      kind: 'blobs',
      blur: 46,
      grow: 0.18,
      items: spec.map(([x, y, r, tone, opacity, dx, dy, period], i) => ({
        x,
        y,
        r,
        tone,
        opacity,
        dx,
        dy,
        ...(moving ? { motion: pingPong(period, i * 3) } : {}),
      })),
    },
  ];
}

/** Waves: one sine line every 20, drifting left a period every 16 s. */
function waves(w: number, h: number): MarkLayer[] {
  const period = 156;
  const n = Math.floor(h / 20) + 2;
  return [
    {
      kind: 'paths',
      tone: 'lt',
      stroke: 1.4,
      items: Array.from({ length: n }, (_, i) => ({
        d: sinePath(14 + i * 20, 4 + 3 * Math.sin(i * 0.7), period, i * 0.55, 0, w + period),
        opacity: 0.18 + 0.16 * (i / n),
      })),
      drift: { dx: -period, motion: { kind: 'loop', period: 16, delay: 0, ease: 'linear', rest: 0 } },
    },
  ];
}

/** Ripples: three centres, each with six still rings and two that spread and fade every 5 s. */
function ripples(w: number, h: number): MarkLayer[] {
  const sx = w / BOARD_WIDTH;
  const centres: [number, number][] = [
    [308 * sx, 112],
    [64, (330 * h) / BOARD_HEIGHT],
    [250 * sx, (452 * h) / BOARD_HEIGHT],
  ];
  const radii = [14, 32, 54, 80, 110, 144];
  return [
    {
      kind: 'paths',
      tone: 'line',
      stroke: 1.3,
      items: centres.flatMap(([x, y]) => radii.map((r, i) => ({ d: circlePath(x, y, r), opacity: 0.3 - i * 0.045 }))),
    },
    {
      kind: 'ripples',
      tone: 'line',
      r: 150,
      stroke: 1.6,
      scale: [0.1, 1],
      opacity: [0.5, 0],
      items: centres.flatMap(([x, y], n) =>
        [0, 1].map((j) => ({
          x,
          y,
          motion: { kind: 'loop', period: 5, delay: n * 1.1 + j * 2.5, ease: [0.2, 0.6, 0.4, 1], rest: 1 } satisfies MotionSpec,
        })),
      ),
    },
  ];
}

/** Leaves: seven big leaves reaching in from the edges, each swaying about its base. */
function leaves(w: number, h: number): MarkLayer[] {
  const k = h / BOARD_HEIGHT;
  const sx = w / BOARD_WIDTH;
  const grow = Math.max(k, 0.7);
  const spec: [number, number, number, number, number, FieldTone, number, number][] = [
    [410, 20, -118, 270, 70, 'dk', 0.55, 1.6],
    [405, 200, -70, 230, 58, 'dk', 0.45, 2.0],
    [-20, 360, 62, 250, 62, 'dk', 0.5, 1.8],
    [-14, 110, 104, 210, 50, 'lt', 0.1, 2.2],
    [320, 560, -18, 250, 60, 'dk', 0.4, 1.4],
    [90, 560, 24, 190, 48, 'lt', 0.09, 2.4],
    [240, -20, 160, 180, 46, 'lt', 0.08, 1.8],
  ];
  return [
    {
      kind: 'leaves',
      veinTone: 'mid',
      veinWidth: 2.2,
      items: spec.map(([x, y, angle, length, half, tone, opacity, sway], n) => ({
        x: x > BOARD_WIDTH / 2 ? w - (BOARD_WIDTH - x) : x * Math.min(sx, 1),
        y: y * k,
        angle,
        length: length * grow,
        half: half * grow,
        ...leafPaths(length * grow, half * grow),
        tone,
        opacity,
        sway,
        motion: pingPong(2 * (5.5 + n * 0.7), n * 1.3, 0.5),
      })),
    },
  ];
}

/** Aurora: three soft beams that sway sideways and brighten. */
function aurora(w: number): MarkLayer[] {
  const sx = w / BOARD_WIDTH;
  const spec: [number, number, number, number, number, FieldTone, number, number][] = [
    [90 * sx, -60, 70, 560, -24, 'key', 9, 0],
    [190 * sx, -80, 54, 600, -18, 'lt', 12, 2],
    [300 * sx, -70, 40, 520, -30, 'keyLight', 8, 4],
  ];
  return [
    {
      kind: 'beams',
      blur: 14,
      opacity: 0.75,
      peak: 0.9,
      sway: { x: [-26, 34], skew: [-6, 6], opacity: [0.35, 0.95] },
      items: spec.map(([x, y, bw, bh, rot, tone, period, delay]) => ({
        x,
        y,
        w: bw,
        h: bh,
        rot,
        tone,
        motion: pingPong(period, delay, 0.5),
      })),
    },
  ];
}

/** Shine: a light streak crosses the field in the first 45% of every 7 s; a still one waits at x 150. */
function shine(w: number, h: number): MarkLayer[] {
  const from = -300;
  const to = w + 250;
  const motion = (delay: number): MotionSpec => ({
    kind: 'loop',
    period: 7,
    delay,
    ease: [0.45, 0, 0.2, 1],
    active: 0.45,
    rest: (150 - from) / (to - from),
  });
  return [
    {
      kind: 'sweep',
      y: -100,
      height: h + 200,
      skew: -22,
      peak: 0.34,
      from,
      to,
      items: [
        { width: 150, opacity: 1, motion: motion(0) },
        { width: 40, opacity: 0.7, motion: motion(0.35) },
      ],
    },
  ];
}

/** Stars: points in the field's text colour; every third one twinkles, in three groups that keep their own time. */
function stars(w: number, h: number): MarkLayer[] {
  const rnd = seeded(11);
  const sizes = [0.7, 0.9, 1.1, 1.4, 1.8];
  const count = Math.round(86 * Math.max(1, (w * h) / (BOARD_WIDTH * BOARD_HEIGHT)));
  const still: Dot[] = [];
  const groups: { items: Dot[]; motion?: MotionSpec }[] = [{ items: [] }, { items: [] }, { items: [] }];
  for (let i = 0; i < count; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = sizes[Math.floor(rnd() * sizes.length)]!;
    const opacity = 0.25 + rnd() * 0.45;
    if (i % 3) {
      still.push({ x, y, r, opacity });
      continue;
    }
    const period = 2.4 + rnd() * 3.1;
    const delay = rnd() * 5;
    const group = groups[(i / 3) % 3]!;
    group.motion ??= pingPong(period, delay, 0.45);
    group.items.push({ x, y, r, opacity: 1 });
  }
  return [
    { kind: 'dots', tone: 'on', items: still },
    ...groups.map(({ items, motion }): MarkLayer => ({
      kind: 'dots',
      tone: 'on',
      items,
      twinkle: { from: 0.12, to: 0.95, motion: motion! },
    })),
  ];
}

export const backgroundSpecs: Record<BackgroundId, BackgroundSpec> = {
  plain: { markOpacity: 1, grain: 0 },
  grain: { markOpacity: 0.5, grain: 1 },
  linen: { markOpacity: 0.5, grain: 0.5, noise: LINEN },
  contour: { markOpacity: 0.5, grain: 0.4, layers: contour },
  reeded: { markOpacity: 0.8, grain: 0, layers: reeded },
  halftone: { markOpacity: 0.9, grain: 0, layers: halftone },
  burst: { markOpacity: 0.8, grain: 0.4, layers: burst },
  rings: { markOpacity: 1, grain: 0, layers: rings },
  mesh: { markOpacity: 1, grain: 0.45, layers: (w) => blobs(w, false) },
  waves: { markOpacity: 0.5, grain: 0.3, layers: waves },
  ripples: { markOpacity: 0.5, grain: 0.4, layers: ripples },
  leaves: { markOpacity: 0.5, grain: 0.4, layers: leaves },
  lava: { markOpacity: 1, grain: 0.45, layers: (w) => blobs(w, true) },
  aurora: { markOpacity: 1, grain: 0.4, layers: aurora },
  shine: { markOpacity: 1, grain: 0.6, layers: shine },
  stars: { markOpacity: 1, grain: 0.35, layers: stars },
};

/** `background` laid out on a field `w` wide and `h` tall. */
export function fieldArt(background: BackgroundId, w: number, h: number): FieldArt {
  const spec = backgroundSpecs[background];
  return {
    markOpacity: spec.markOpacity,
    layers: spec.layers?.(w, h) ?? [],
    noise: [...(spec.noise ?? []), ...(spec.grain ? grainNoise(spec.grain) : [])],
  };
}

/** Whether a layer has anything that moves. */
export function layerMoves(layer: MarkLayer): boolean {
  switch (layer.kind) {
    case 'paths':
      return layer.drift !== undefined;
    case 'dots':
      return layer.twinkle !== undefined;
    case 'blobs':
      return layer.items.some((item) => item.motion);
    case 'reeds':
      return false;
    case 'ripples':
    case 'beams':
    case 'leaves':
    case 'sweep':
      return true;
  }
}
