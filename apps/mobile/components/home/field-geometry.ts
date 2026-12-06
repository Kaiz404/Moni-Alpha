/**
 * The shapes of Home's field backgrounds, in the canvas boards' 390-wide space and a field `fh` tall.
 * Ported from ~/.local/share/moni-canvas/surface-r5/gen.py (grain, linen, contour, waves, ripples,
 * leaves) and custom-r1/gen2.py (the rest). Paths are SVG strings so one Skia Path draws each layer.
 */
import { mixHex } from '@/lib/theme/glyph-on';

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

const INK = '#17181a';

export function fieldTones(tokens: {
  fieldTop: string;
  fieldBottom: string;
  fieldGrainLight: string;
  fieldGrainDark: string;
  mintKey: string;
  onField: string;
}): FieldTones {
  return {
    top: tokens.fieldTop,
    bottom: tokens.fieldBottom,
    mid: mixHex(tokens.fieldTop, tokens.fieldBottom, 0.5),
    lt: tokens.fieldGrainLight,
    dk: tokens.fieldGrainDark,
    light: tokens.onField.toLowerCase() === INK,
    key: tokens.mintKey,
    on: tokens.onField,
  };
}

/** The tone marks take on this field: dark on a pale field, light otherwise. */
export function markTone(tones: FieldTones) {
  return tones.light ? tones.dk : tones.lt;
}

/** A seeded generator (mulberry32), so a texture draws the same every time. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f1 = (n: number) => n.toFixed(1);

function circle(cx: number, cy: number, r: number) {
  return `M${f1(cx - r)},${f1(cy)} a${f1(r)},${f1(r)} 0 1,0 ${f1(2 * r)},0 a${f1(r)},${f1(r)} 0 1,0 ${f1(-2 * r)},0 `;
}

export function sinePath(y0: number, amp: number, period: number, phase: number, x0: number, x1: number, step = 4) {
  let d = '';
  for (let x = x0; x <= x1; x += step) {
    d += `${d ? 'L' : 'M'}${x},${f1(y0 + amp * Math.sin((2 * Math.PI * x) / period + phase))} `;
  }
  return d;
}

/** Waves: one sine line every 20, drifting left a period every 16 s. */
export const WAVE_PERIOD = 156;
export function waveLines(fh: number) {
  const n = Math.floor(fh / 20) + 2;
  return Array.from({ length: n }, (_, i) => ({
    d: sinePath(14 + i * 20, 4 + 3 * Math.sin(i * 0.7), WAVE_PERIOD, i * 0.55, 0, DESIGN_WIDTH + WAVE_PERIOD),
    opacity: 0.18 + 0.16 * (i / n),
  }));
}

/** Contour: three sets of wobbly closed lines, every fourth one bolder. */
export function contourLines(fh: number) {
  const out: { d: string; width: number; opacity: number }[] = [];
  const sets: [number, number, number, number][] = [
    [330, 80, 9, 0.3],
    [40, (460 * fh) / 560, 8, 1.7],
    [215, (300 * fh) / 560, 4, 2.6],
  ];
  for (const [cx, cy, n, ph] of sets) {
    for (let i = 0; i < n; i++) {
      const r0 = 18 + i * 24;
      let d = '';
      for (let st = 0; st < 73; st++) {
        const th = (st / 72) * 2 * Math.PI;
        const r = r0 * (1 + 0.13 * Math.sin(3 * th + ph + i * 0.18) + 0.07 * Math.sin(5 * th - ph * 2));
        d += `${d ? 'L' : 'M'}${f1(cx + r * Math.cos(th))},${f1(cy + r * 0.82 * Math.sin(th))} `;
      }
      const bold = i % 4 === 3;
      out.push({ d: `${d}Z`, width: bold ? 1.6 : 1, opacity: bold ? 0.26 : 0.16 });
    }
  }
  return out;
}

/** Ripples: three centres, each with six still rings and two spreading ones. */
export function rippleCentres(fh: number): [number, number][] {
  return [
    [308, 112],
    [64, (330 * fh) / 560],
    [250, (452 * fh) / 560],
  ];
}
export const RIPPLE_RINGS = [14, 32, 54, 80, 110, 144];

/** One leaf blade and its veins, pointing up from its base at 0,0. */
export function leafPaths(length: number, half: number) {
  const L = length;
  const w = half;
  const blade = `M0,0 C${f1(w)},${f1(-L * 0.22)} ${f1(w * 0.95)},${f1(-L * 0.72)} 0,${f1(-L)} C${f1(-w * 0.95)},${f1(-L * 0.72)} ${f1(-w)},${f1(-L * 0.22)} 0,0 Z`;
  let veins = '';
  for (let j = 1; j < 9; j++) {
    const yy = -L * (0.12 + j * 0.095);
    const side = w * 0.95 * Math.sin(Math.PI * (0.12 + j * 0.095)) ** 0.8;
    veins += `M0,${f1(yy)} L${f1(side)},${f1(yy - L * 0.07)} M0,${f1(yy)} L${f1(-side)},${f1(yy - L * 0.07)} `;
  }
  return { blade, veins: `${veins}M0,0 L0,${f1(-L * 0.96)}` };
}

export type Leaf = {
  x: number;
  y: number;
  angle: number;
  blade: string;
  veins: string;
  tone: 'lt' | 'dk';
  opacity: number;
  /** Sways ±sway degrees about its base over `period` seconds, `delay` ahead. */
  sway: number;
  period: number;
  delay: number;
};

export function leaves(fh: number): Leaf[] {
  const k = fh / 560;
  const grow = Math.max(k, 0.7);
  const spec: [number, number, number, number, number, 'lt' | 'dk', number, number][] = [
    [410, 20, -118, 270, 70, 'dk', 0.55, 1.6],
    [405, 200, -70, 230, 58, 'dk', 0.45, 2.0],
    [-20, 360, 62, 250, 62, 'dk', 0.5, 1.8],
    [-14, 110, 104, 210, 50, 'lt', 0.1, 2.2],
    [320, 560, -18, 250, 60, 'dk', 0.4, 1.4],
    [90, 560, 24, 190, 48, 'lt', 0.09, 2.4],
    [240, -20, 160, 180, 46, 'lt', 0.08, 1.8],
  ];
  return spec.map(([x, y, angle, L, w, tone, opacity, sway], n) => ({
    x,
    y: y * k,
    angle,
    ...leafPaths(L * grow, w * grow),
    tone,
    opacity,
    sway,
    period: 5.5 + n * 0.7,
    delay: n * 1.3,
  }));
}

/** Reeded: 15-wide flutes, light on the left edge and dark on the right. */
export const REED_WIDTH = 15;

/** Halftone: dots on a 13 grid that shrink away from the top right. */
export function halftonePath(fh: number) {
  const step = 13;
  let d = '';
  for (let j = 0; j <= Math.floor(fh / step); j++) {
    for (let i = 0; i < 31; i++) {
      const x = i * step + (j % 2 ? step / 2 : 0);
      const y = j * step;
      const dist = Math.hypot((DESIGN_WIDTH - x) / DESIGN_WIDTH, (y / fh) * 0.9);
      const r = Math.max(0, 3.4 * (1 - dist / 1.05));
      if (r > 0.35) d += circle(x, y, r);
    }
  }
  return d;
}

/** Burst: 84 short strokes radiating from the top right. */
export function burstPath() {
  const rnd = seeded(7);
  const [cx, cy] = [312, 92];
  let d = '';
  for (let i = 0; i < 84; i++) {
    const a = (i / 84) * 2 * Math.PI + (rnd() * 0.06 - 0.03);
    const r0 = 46 + rnd() * 70 + (i % 3) * 40;
    const ln = 12 + rnd() * 18;
    d += `M${f1(cx + r0 * Math.cos(a))},${f1(cy + r0 * Math.sin(a))} L${f1(cx + (r0 + ln) * Math.cos(a))},${f1(cy + (r0 + ln) * Math.sin(a))} `;
  }
  return d;
}

/** Rings: wide concentric bands around a point near the bottom left. */
export function ringsPath(fh: number) {
  let d = '';
  for (let r = 28; r < 760; r += 34) d += circle(36, fh - 30, r);
  return d;
}

/** Mesh and Lava: four soft blobs, each drifting `dx, dy` and growing 18% over `period` when moving. */
export function blobs(tones: FieldTones) {
  return [
    { x: 318, y: 84, r: 150, color: mixHex(tones.top, tones.key, 0.55), opacity: 0.75, dx: -40, dy: 50, period: 13 },
    { x: 54, y: 250, r: 170, color: tones.lt, opacity: 0.45, dx: 60, dy: -30, period: 17 },
    { x: 240, y: 420, r: 160, color: tones.dk, opacity: 0.6, dx: -50, dy: -40, period: 15 },
    { x: 392, y: 300, r: 100, color: tones.key, opacity: 0.4, dx: -30, dy: 40, period: 11 },
  ].map((blob, i) => ({ ...blob, delay: i * 3 }));
}

/** Aurora: three soft beams that sway sideways and brighten. */
export function auroraBeams(tones: FieldTones) {
  return [
    { x: 90, y: -60, w: 70, h: 560, rot: -24, color: tones.key, period: 9, delay: 0 },
    { x: 190, y: -80, w: 54, h: 600, rot: -18, color: tones.lt, period: 12, delay: 2 },
    { x: 300, y: -70, w: 40, h: 520, rot: -30, color: mixHex(tones.key, '#ffffff', 0.4), period: 8, delay: 4 },
  ];
}

/** Stars: 86 points; every third one twinkles. */
export function stars(fh: number) {
  const rnd = seeded(11);
  const sizes = [0.7, 0.9, 1.1, 1.4, 1.8];
  return Array.from({ length: 86 }, (_, i) => {
    const x = rnd() * DESIGN_WIDTH;
    const y = rnd() * fh;
    const r = sizes[Math.floor(rnd() * sizes.length)]!;
    const opacity = 0.25 + rnd() * 0.45;
    const twinkle = i % 3 === 0 ? { period: 2.4 + rnd() * 3.1, delay: rnd() * 5 } : null;
    return { x, y, r, opacity, twinkle };
  });
}

/** How strongly each background's marks show, as the boards draw them (gen2.py's OPACITY). */
export const MARK_OPACITY: Record<string, number> = {
  reeded: 0.8,
  halftone: 0.9,
  burst: 0.8,
  rings: 1,
  mesh: 1,
  lava: 1,
  aurora: 1,
  shine: 1,
  stars: 1,
  plain: 1,
};
export function markOpacity(background: string) {
  return MARK_OPACITY[background] ?? 0.5;
}

/** The grain each background lays over its marks, as a share of Grain's own (gen.py's `strength`). */
export const GRAIN_UNDER: Record<string, number> = {
  grain: 1,
  linen: 0.5,
  contour: 0.4,
  burst: 0.4,
  mesh: 0.45,
  lava: 0.45,
  aurora: 0.4,
  shine: 0.6,
  stars: 0.35,
  waves: 0.3,
  ripples: 0.4,
  leaves: 0.4,
};
