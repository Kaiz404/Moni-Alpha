import { describe, expect, it } from 'vitest';

import {
  catLiveSvg,
  catMonoSvg,
  catRig,
  catSvg,
  figure,
  lockupHtml,
  monoFigure,
  wordmarkHtml,
} from '../cat';

describe('figure', () => {
  it('draws the happy cat on Deep mint: tilted, arc eyes, coin lifted to the chest', () => {
    const happy = figure('happy', 'deep');
    expect(happy).toMatch(
      /^<g transform="translate\(0 -10\) rotate\(-4 120 198\) translate\(120 198\) scale\(1 0\.9\) translate\(-120 -198\)">/,
    );
    expect(happy).toContain(
      '<path d="M51 112 L59.4 46.6 Q60.8 35.7 69.4 42.5 L102 68 L92 112 Z" fill="#FFFDF8"></path>',
    );
    expect(happy).toContain(
      '<rect x="103" y="76" width="34" height="10" rx="5.0" fill="#236B47"></rect>',
    );
    expect(happy).toContain(
      '<path d="M97 134 Q106 116 115 134" fill="none" stroke="#17181A" stroke-width="7" stroke-linecap="round"></path>',
    );
    expect(happy).toContain(
      '<circle cx="120" cy="172" r="22" fill="#F7CF3A" stroke="#17181A" stroke-width="2.5"></circle>',
    );
    expect(happy).toContain('transform="rotate(14 99 180)"');
  });

  it('paints the body Deep mint with Paper eyes on a light page', () => {
    expect(figure('neutral', 'none')).toContain(
      '<rect x="100" y="117" width="12" height="28" rx="6" fill="#FFFDF8"></rect>',
    );
  });
});

describe('catSvg', () => {
  it('draws the app-icon tile at radius 22%', () => {
    expect(catSvg('neutral')).toMatch(
      /^<svg width="180" height="180" viewBox="0 0 240 240" aria-hidden="true" data-id="x" style="display: block; flex: none"><rect width="240" height="240" rx="52\.8" fill="#236B47"><\/rect><g /,
    );
  });

  it('crops an untiled cat taller when the coin goes over its head', () => {
    expect(catSvg('celebrate', { size: 99, tile: false, ground: 'none', label: 'Moni' })).toMatch(
      /^<svg width="96" height="99" viewBox="24 10 192 198" role="img" aria-label="Moni"/,
    );
  });
});

describe('catRig', () => {
  it('takes the neutral cat apart: eyes between the pills, coin at the chest, paws hugging it', () => {
    const rig = catRig('neutral', 'none');
    expect(rig.eyes).toEqual([120, 131]);
    expect(rig.blinks).toBe(true);
    expect(rig.coin).toEqual([120, 178, 22]);
    expect(rig.paws).toEqual([
      [99, 186, 14],
      [141, 186, -14],
    ]);
    expect(rig.crop).toEqual([24, 19, 192, 192]);
    expect(rig.parts.ears[1]).toMatch(/^<g transform="translate\(240 0\) scale\(-1 1\)">/);
  });

  it('keys each paw with its own ellipse under the fill, since react-native-svg ignores paint-order', () => {
    const [left] = catRig('neutral', 'none').parts.paws;
    expect(left).toBe(
      '<ellipse cx="99" cy="186" rx="10" ry="14" fill="#F6F2E9" stroke="#F6F2E9" stroke-width="4" transform="rotate(14 99 186)"></ellipse>' +
        '<ellipse cx="99" cy="186" rx="10" ry="14" fill="#236B47" transform="rotate(14 99 186)"></ellipse>',
    );
  });

  it('gives the sleepy cat shut eyes that never blink and the hidden cat no eyes at all', () => {
    expect(catRig('sleepy').blinks).toBe(false);
    expect(catRig('hidden')).toMatchObject({ eyes: null, blinks: false });
    expect(catRig('hidden').parts.eyes).toBe('');
  });

  it('raises the celebrate coin over the head in the tall crop', () => {
    expect(catRig('celebrate')).toMatchObject({ coin: [120, 42, 19], crop: [21, 10, 198, 198] });
  });
});

describe('catLiveSvg', () => {
  it("draws the page cat at catSvg's size, with the body breathing about its base and the eyes blinking about their centre", () => {
    const live = catLiveSvg('neutral', { size: 93 });
    expect(live).toMatch(
      /^<svg width="96" height="93" viewBox="24 22 192 186" aria-hidden="true" class="moni-cat"/,
    );
    expect(live).toContain(
      '<g class="moni-cat-hop"><g transform="translate(120 198)"><g class="moni-cat-breathe"><g transform="translate(-120 -198)">',
    );
    expect(live).toContain(
      '<g transform="translate(120 131)"><g class="moni-cat-blink"><g transform="translate(-120 -131)"><rect x="100"',
    );
  });

  it('leaves shut eyes out of the blink', () => {
    expect(catLiveSvg('sleepy')).not.toContain('moni-cat-blink');
  });
});

describe('the one-colour cat', () => {
  it('fills one rect through a mask, so every cut-out is transparent', () => {
    const mono = monoFigure('neutral', 'currentColor', 'm');
    expect(mono).toContain(
      '<mask id="m" maskUnits="userSpaceOnUse" x="-40" y="-40" width="320" height="320">',
    );
    expect(mono).toContain(
      '<rect x="-40" y="-40" width="320" height="320" fill="currentColor" mask="url(#m)"></rect></g>',
    );
  });

  it('picks a light tile for a dark cat and a dark tile for a light one', () => {
    expect(catMonoSvg('neutral', { tile: true, maskId: 'a' })).toContain('fill="#D3E4D4"></rect>');
    expect(catMonoSvg('neutral', { tile: 'round', color: '#FFFFFF', maskId: 'b' })).toContain(
      '<circle cx="120" cy="120" r="120" fill="#2B3A30"></circle>',
    );
  });
});

describe('wordmark and lockups', () => {
  it('spells monicat with the drawn dot on its i', () => {
    expect(wordmarkHtml(48).replace(/<[^>]*>/g, '')).toBe('monıcat');
    expect(wordmarkHtml(48, { dot: false }).replace(/<[^>]*>/g, '')).toBe('monicat');
  });

  it('keeps the word and the horizontal lockup left to right on a right-to-left page', () => {
    expect(wordmarkHtml(48)).toMatch(/^<div style="display: inline-flex; direction: ltr;/);
    expect(lockupHtml('horizontal')).toMatch(/^<div style="display: inline-flex; direction: ltr;/);
  });

  it('draws the i-dot as shares of the font size', () => {
    expect(wordmarkHtml(48)).toContain(
      'top: 6.2px; width: 8.2px; height: 8.2px; margin-left: -4.1px; border-radius: 50%; background: #236B47',
    );
  });

  it('rounds a tie to the even digit, as the Python art module did', () => {
    expect(wordmarkHtml(0.25)).toContain('font-size: 0.2px;');
    expect(wordmarkHtml(0.75)).toContain('font-size: 0.8px;');
  });

  it('keeps the cat beside the word, never inside it, with a Mint key dot on dark', () => {
    const lockup = lockupHtml('stacked', { size: 80, ground: 'dark' });
    expect(lockup).toMatch(/^<div style="[^"]*gap: 12\.8px"><svg width="80" height="80" /);
    expect(lockup).toContain('<span>mon</span>');
    expect(lockup).toContain('<span>cat</span></div>');
    expect(lockup.split('<span>mon</span>')[1]).not.toContain('<svg');
    expect(lockup).toContain('color: #F6F3ED');
    expect(lockup).toContain('background: #8ECF9D');
  });
});
