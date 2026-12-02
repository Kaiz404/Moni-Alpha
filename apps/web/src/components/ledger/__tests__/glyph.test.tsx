import { mdiBellOutline, mdiCash } from '@mdi/js';
import { bubbleGlyph } from '@repo/design';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Bubble } from '../glyph';

describe('Bubble', () => {
  it('fills with the category colour', () => {
    expect(renderToStaticMarkup(<Bubble icon="food" color="#FF8A65" />)).toContain('background:#FF8A65');
  });

  it('draws a capture to review as a dashed ring in its category colour', () => {
    const html = renderToStaticMarkup(<Bubble icon="food" color="#FF8A65" dashed />);
    expect(html).toContain('border-color:#FF8A65');
    expect(html).not.toContain('background:');
  });

  it('draws no colour as the plain Sand bubble', () => {
    expect(renderToStaticMarkup(<Bubble icon="swap-horizontal" color={null} />)).toContain('data-plain="true"');
  });

  const line = (name: string) => {
    const drawn = bubbleGlyph(name, () => false);
    return drawn.set === 'category' ? drawn.glyph.line : '';
  };

  it('draws a category in Phosphor Duotone, with a Paper second tone on its colour', () => {
    const html = renderToStaticMarkup(<Bubble icon="cash" color="#FF8A65" />);
    expect(html).toContain(line('cash'));
    expect(html).toContain('fill="#FFFDF8" fill-opacity="0.6"');
    expect(html).not.toContain(mdiCash);
  });

  it('keeps the second tone in the line colour off a solid colour', () => {
    for (const bubble of [<Bubble key="plain" icon="swap-horizontal" color={null} />, <Bubble key="dashed" icon="car" color="#FF8A65" dashed />])
      expect(renderToStaticMarkup(bubble)).toContain('fill="currentColor" fill-opacity="0.2"');
  });

  it('draws a wallet and a control in MDI', () => {
    expect(renderToStaticMarkup(<Bubble mdi icon="cash" color="#FF8A65" />)).toContain(mdiCash);
    expect(renderToStaticMarkup(<Bubble icon="bell-outline" color={null} />)).toContain(mdiBellOutline);
  });

  it('draws a capture with no category as the "?"', () => {
    expect(renderToStaticMarkup(<Bubble icon={null} color={null} />)).toContain(line('help-circle-outline'));
  });

  it('draws the smallest bubbles larger than asked', () => {
    expect(renderToStaticMarkup(<Bubble icon="car" color="#FF8A65" size={22} glyph={12} />)).toContain('width="14"');
  });
});
