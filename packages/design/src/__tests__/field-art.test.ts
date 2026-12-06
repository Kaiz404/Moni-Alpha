import { describe, expect, it } from 'vitest';

import {
  backgroundSpecs,
  cardSweep,
  dotGrid,
  fieldArt,
  layerMoves,
  motionCss,
  motionProgress,
  stripeBand,
  streakWidth,
  type FieldArt,
} from '../field-art';
import { backgroundIds, backgrounds } from '../themes';

/** FNV-1a, so a long path reads as a short stamp in the snapshot. */
function stamp(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return `${text.length}:${h.toString(16).padStart(8, '0')}`;
}

function readable(art: FieldArt) {
  return JSON.parse(
    JSON.stringify(art, (key, value: unknown) => {
      if ((key === 'd' || key === 'blade' || key === 'veins') && typeof value === 'string') return stamp(value);
      if (typeof value === 'number') return Math.round(value * 1000) / 1000;
      return value;
    }),
  ) as unknown;
}

describe('field art', () => {
  it.each(backgroundIds)('lays %s out the same on the phone and the web (390 by 560 and 1100 by 372)', (id) => {
    expect({ phone: readable(fieldArt(id, 390, 560)), wide: readable(fieldArt(id, 1100, 372)) }).toMatchSnapshot();
  });

  it('moves exactly the backgrounds the catalogue calls moving', () => {
    const moving = backgroundIds.filter((id) => fieldArt(id, 390, 560).layers.some(layerMoves));
    expect(moving).toEqual(backgroundIds.filter((id) => backgrounds[id].moving));
  });

  it('draws Grain as two noise layers at the boards’ 0.34, at half strength over the gradient', () => {
    const grain = fieldArt('grain', 390, 560);
    expect(grain.markOpacity).toBe(0.5);
    expect(grain.layers).toEqual([]);
    expect(grain.noise.map((layer) => [layer.tone, layer.channel, layer.freqX, layer.seed, layer.opacity])).toEqual([
      ['lt', 'r', 0.9, 3, 0.34],
      ['dk', 'g', 0.75, 9, 0.34],
    ]);
  });

  it('keeps the phone’s 86 stars up to a 560-tall field and adds more by area on a wide one', () => {
    const count = (w: number, h: number) =>
      fieldArt('stars', w, h).layers.reduce((n, layer) => n + (layer.kind === 'dots' ? layer.items.length : 0), 0);
    expect(count(390, 440)).toBe(86);
    expect(count(390, 560)).toBe(86);
    expect(count(1100, 372)).toBe(161);
  });

  it('pins Burst and the fourth blob to the right edge and keeps a mark’s size on a wide field', () => {
    const blob = (w: number) => {
      const layer = fieldArt('lava', w, 400).layers[0]!;
      return layer.kind === 'blobs' ? layer.items[3]! : null;
    };
    expect([blob(390)?.x, blob(1100)?.x]).toEqual([392, 1102]);
    expect([blob(390)?.r, blob(1100)?.r]).toEqual([100, 100]);
  });

  it('parks Shine’s streak at x 150 when still, whatever the width', () => {
    for (const w of [390, 1100]) {
      const layer = fieldArt('shine', w, 400).layers[0]!;
      if (layer.kind !== 'sweep') throw new Error('Shine draws a sweep');
      const at = layer.from + (layer.to - layer.from) * layer.items[0]!.motion.rest;
      expect(at).toBeCloseTo(150);
    }
  });

  it('puts every still layer before the moving ones, so a renderer can draw them on separate surfaces', () => {
    for (const id of backgroundIds) {
      const moves = fieldArt(id, 390, 560).layers.map(layerMoves);
      expect(moves).toEqual([...moves].sort((a, b) => Number(a) - Number(b)));
    }
  });

  it('has a spec for every background', () => {
    expect(Object.keys(backgroundSpecs).sort()).toEqual([...backgroundIds].sort());
  });
});

describe('motion', () => {
  it('runs a pingPong 0 → 1 → 0 and a loop that rests after its active share', () => {
    const ping = { kind: 'pingPong', period: 10, delay: 0, ease: 'linear', rest: 0 } as const;
    expect([0, 2.5, 5, 7.5, 10].map((s) => motionProgress(s, ping))).toEqual([0, 0.5, 1, 0.5, 0]);
    const sweep = { kind: 'loop', period: 10, delay: 0, ease: 'linear', active: 0.5, rest: 0 } as const;
    expect([0, 2.5, 5, 7.5].map((s) => motionProgress(s, sweep))).toEqual([0, 0.5, 1, 1]);
    expect(motionProgress(1, { ...sweep, delay: 1.5 })).toBe(0.5);
  });

  it('writes a motion as CSS custom properties', () => {
    expect(motionCss(cardSweep.motion)).toEqual({ '--t': '5s', '--d': '0s', '--e': 'cubic-bezier(0.45, 0, 0.2, 1)' });
  });
});

describe('wallet finishes', () => {
  it('scales stripes, dots and the shine streak with the card, never under their floors nor past the phone’s band', () => {
    expect([stripeBand(148), stripeBand(390), stripeBand(60), stripeBand(900)]).toEqual([9, 24, 8, 24]);
    expect([dotGrid(148), dotGrid(390), dotGrid(60), dotGrid(900)]).toEqual([11, 29, 10, 29]);
    expect([streakWidth(148), streakWidth(60)]).toEqual([41, 28]);
  });
});
