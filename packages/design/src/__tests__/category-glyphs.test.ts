import { categoryIconNames, noCategoryIcon } from '@repo/types';
import { describe, expect, it } from 'vitest';

import { bubbleGlyph } from '../bubble-glyph';
import { categoryGlyphs } from '../category-glyphs';
import { categoryGlyphPaths } from '../category-glyphs.generated';

const never = () => false;

describe('category glyphs', () => {
  it('draws every catalogue icon and the "?" of no category, each in two layers', () => {
    for (const name of [...categoryIconNames, noCategoryIcon]) {
      const drawn = bubbleGlyph(name, never);
      if (drawn.set !== 'category') throw new Error(`${name} drew ${drawn.name}`);
      expect(drawn.glyph, name).not.toEqual(categoryGlyphPaths['shape-outline']);
      expect(drawn.glyph.tone, name).toMatch(/^M.+Z$/i);
      expect(drawn.glyph.line, name).toMatch(/^M.+Z$/i);
    }
  });

  it('gives no two icons the same drawing', () => {
    const icons = Object.values(categoryGlyphs);
    expect(new Set(icons).size).toBe(icons.length);
    const drawn = Object.values(categoryGlyphPaths);
    expect(new Set(drawn.map((glyph) => glyph.line)).size).toBe(drawn.length);
  });

  it('draws no name as no category', () => {
    for (const name of [null, undefined, ''])
      expect(bubbleGlyph(name, never)).toEqual({ set: 'category', glyph: categoryGlyphPaths['help-circle-outline'] });
  });

  it('leaves an interface icon to the app, and draws a category icon it has never heard of as a shape', () => {
    expect(bubbleGlyph('bell-outline', (name) => name === 'bell-outline')).toEqual({ set: 'interface', name: 'bell-outline' });
    expect(bubbleGlyph('icon-from-a-newer-moni', never)).toEqual({ set: 'category', glyph: categoryGlyphPaths['shape-outline'] });
    expect(bubbleGlyph('constructor', never)).toEqual({ set: 'category', glyph: categoryGlyphPaths['shape-outline'] });
  });

  it('carries Phosphor’s licence with the glyphs', async () => {
    const { readFileSync } = await import('node:fs');
    const source = readFileSync(new URL('../category-glyphs.generated.ts', import.meta.url), 'utf8');
    expect(source).toContain('Copyright (c) 2023 Phosphor Icons');
    expect(source).toContain('Permission is hereby granted, free of charge');
  });
});
