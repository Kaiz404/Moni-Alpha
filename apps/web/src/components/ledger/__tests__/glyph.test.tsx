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
});
