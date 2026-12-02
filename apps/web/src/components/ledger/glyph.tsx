import { bubbleGlyph, duotoneOnColour, duotonePlainOpacity, duotoneViewBox } from '@repo/design';
import { legacyColor } from '@repo/types';
import type { CSSProperties } from 'react';
import { glyphPath, hasGlyph } from '@/lib/glyph-path';
import './glyph.css';

/** An MDI glyph by its name: a control's, or a wallet's. A category's icon is `CategoryGlyph`. */
export function Glyph({ name, size = 20, className }: { name: string | null | undefined; size?: number; className?: string }) {
  const path = glyphPath(name);
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} className={className} style={{ flex: 'none' }}>
      <path d={path} fill="currentColor" />
    </svg>
  );
}

/**
 * The one drawing of a category's icon: Phosphor Duotone, by the MDI name its row stores. `onColour` when
 * it sits on a category's solid colour, where the second tone is Paper.
 */
export function CategoryGlyph({ name, onColour, size = 20 }: { name: string | null | undefined; onColour: boolean; size?: number }) {
  const drawn = bubbleGlyph(name, hasGlyph);
  if (drawn.set === 'interface') return <Glyph name={drawn.name} size={size} />;
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${duotoneViewBox} ${duotoneViewBox}`} width={size} height={size} style={{ flex: 'none' }}>
      <path
        d={drawn.glyph.tone}
        fill={onColour ? duotoneOnColour.fill : 'currentColor'}
        fillOpacity={onColour ? duotoneOnColour.opacity : duotonePlainOpacity}
      />
      <path d={drawn.glyph.line} fill="currentColor" />
    </svg>
  );
}

/** Phosphor's lines fill less of their square than MDI's, so the smallest bubbles draw them larger. */
const SMALL_BUBBLE_GLYPH: Readonly<Record<number, number>> = { 18: 12, 20: 13, 22: 14, 24: 15 };

/**
 * A category bubble: the category's colour solid with an Ink glyph (tokens.md Lists and rows). No colour
 * is a transfer's Sand bubble; `dashed` is a capture still to review, its dashed ring in the category's colour. `mdi` says the icon is a
 * wallet's or a control's, whose names overlap the category catalogue.
 */
export function Bubble({
  icon,
  color,
  size = 42,
  glyph = Math.round(size * 0.48),
  dashed = false,
  label,
  mdi = false,
}: {
  icon: string | null | undefined;
  color: string | null | undefined;
  size?: number;
  glyph?: number;
  dashed?: boolean;
  label?: string;
  mdi?: boolean;
}) {
  const style: CSSProperties = { width: size, height: size };
  if (color) style[dashed ? 'borderColor' : 'background'] = legacyColor(color);
  return (
    <span className="bubble" data-dashed={dashed || undefined} data-plain={!color || undefined} style={style} aria-label={label} role={label ? 'img' : undefined}>
      {mdi ? (
        <Glyph name={icon} size={glyph} />
      ) : (
        <CategoryGlyph name={icon} onColour={Boolean(color) && !dashed} size={SMALL_BUBBLE_GLYPH[size] ?? glyph} />
      )}
    </span>
  );
}

/** A person's rounded-square initial, coloured by who owes whom. */
export function PersonTile({ name, owedToMe, size = 40 }: { name: string; owedToMe: boolean; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="person-tile"
      data-side={owedToMe ? 'in' : 'out'}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.36), fontSize: Math.round(size * 0.4) }}
    >
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}
