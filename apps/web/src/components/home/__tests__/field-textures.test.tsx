import { readFileSync } from 'node:fs';
import { cardSweep, fieldArt } from '@repo/design';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FieldTile } from '../home-field';
import { LiveLayer, splitLayers } from '../field-textures';

const count = (html: string, pattern: RegExp) => html.match(pattern)?.length ?? 0;

describe('field textures', () => {
  it('draws the Halftone tile as one path, not a node per dot', () => {
    const html = renderToStaticMarkup(<FieldTile background="halftone" size={56} />);
    expect(count(html, /<path /g)).toBe(1);
    expect(count(html, /<circle /g)).toBe(0);
  });

  it('draws Lava’s blobs as four boxes blurred by CSS that move by transform', () => {
    const { still, moving } = splitLayers(fieldArt('lava', 1100, 372));
    expect(still).toEqual([]);
    const html = renderToStaticMarkup(<>{moving.map((layer, i) => <LiveLayer key={i} id="f" layer={layer} w={1100} h={372} strength={1} />)}</>);
    expect(count(html, /class="fx fx-lava"/g)).toBe(4);
    expect(count(html, /filter:blur\(46px\)/g)).toBe(4);
    expect(html).not.toContain('feGaussianBlur');
  });

  it('runs Stars’ twinkles as three layers, not one animation a star', () => {
    const { moving } = splitLayers(fieldArt('stars', 1100, 372));
    const html = renderToStaticMarkup(<>{moving.map((layer, i) => <LiveLayer key={i} id="f" layer={layer} w={1100} h={372} strength={1} />)}</>);
    expect(count(html, /class="fx fx-twinkle"/g)).toBe(3);
  });

  it('parks a still Shine streak at x 150 in a tile', () => {
    const html = renderToStaticMarkup(<FieldTile background="shine" size={56} />);
    expect(count(html, /translate\(150,0\) skewX\(-22\)/g)).toBe(2);
  });

  it('keeps the CSS loops’ resting shares those of the spec', () => {
    const field = readFileSync(new URL('../home-field.css', import.meta.url), 'utf8');
    const finish = readFileSync(new URL('../../wallets/wallet-finish.css', import.meta.url), 'utf8');
    const shine = fieldArt('shine', 390, 560).layers[0]!;
    if (shine.kind !== 'sweep') throw new Error('Shine draws a sweep');
    expect(field).toMatch(new RegExp(`@keyframes mf-sweep \\{[^@]*${shine.items[0]!.motion.active! * 100}%,`));
    expect(finish).toMatch(new RegExp(`@keyframes wf-sweep \\{[^@]*${cardSweep.motion.active! * 100}%,`));
  });
});
