import { noCategoryIcon } from '@repo/types';

import type { CategoryGlyphName, DuotoneGlyph } from './category-glyphs';
import { categoryGlyphPaths } from './category-glyphs.generated';

/** The glyphs' own square. */
export const duotoneViewBox = 256;

/** On a category's solid colour the second tone is Paper, in both themes. */
export const duotoneOnColour = { fill: '#FFFDF8', opacity: 0.6 } as const;

/** Anywhere else (Sand, Paper, a light line on a dark colour) the second tone is the line's own colour. */
export const duotonePlainOpacity = 0.2;

const isCategoryGlyph = (name: string): name is CategoryGlyphName => Object.hasOwn(categoryGlyphPaths, name);

/**
 * What a category bubble draws for the icon name a row carries. No name is no category. A name
 * outside the catalogue is an interface icon when the app ships it (a close or a bell in a bubble);
 * any other is a category icon this build doesn't know, drawn as the generic shape.
 */
export function bubbleGlyph<Name extends string>(
  name: Name | null | undefined,
  isInterfaceIcon: (name: Name) => boolean,
): { set: 'category'; glyph: DuotoneGlyph } | { set: 'interface'; name: Name } {
  if (!name) return { set: 'category', glyph: categoryGlyphPaths[noCategoryIcon] };
  if (isCategoryGlyph(name)) return { set: 'category', glyph: categoryGlyphPaths[name] };
  if (isInterfaceIcon(name)) return { set: 'interface', name };
  return { set: 'category', glyph: categoryGlyphPaths['shape-outline'] };
}
