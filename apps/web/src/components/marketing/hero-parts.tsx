import type { ReactNode } from 'react';
import { CategoryGlyph } from '@/components/ledger/glyph';
import { MdiIcon } from './parts';

/**
 * A row bubble in the hero's illustrations. `tone` is a bright category colour (Ink glyph in both themes) or a
 * pastel block (its glyph follows the theme's on-pastel colour).
 */
export function HeroBubble({
  size,
  glyph,
  icon,
  category,
  tone,
  children,
}: {
  size: number;
  glyph: number;
  icon?: string;
  /** A category's icon name, drawn as the app draws it; `icon` is an MDI path. */
  category?: string;
  tone: string;
  children?: ReactNode;
}) {
  return (
    <span className="hx-rb" data-tone={tone} style={{ width: size, height: size }}>
      {category ? (
        <CategoryGlyph name={category} onColour={tone !== 'sand' && tone !== 'dashed'} size={glyph} />
      ) : icon ? (
        <MdiIcon path={icon} size={glyph} />
      ) : (
        children
      )}
    </span>
  );
}
