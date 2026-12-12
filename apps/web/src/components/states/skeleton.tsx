import type { CSSProperties } from 'react';

type Size = number | `${number}%` | 'auto';

/**
 * W2-States' loading block: a Sand shape the size of what it stands in for, shown after 300 ms of a session's
 * first load, with the one shared shimmer passing over it (none under Reduce motion). Labels, titles and
 * controls are never blocks.
 * `circle` for an icon or avatar, `card` for a map or chart area, `box` for a field or chip, a pill otherwise. `tone="field"` sits on Mint; `tone="text"` takes the colour of the text it stands in for, for a count inside a chip.
 */
export function Block({
  w,
  h,
  shape = 'pill',
  tone,
  grow = false,
  style,
}: {
  w?: Size;
  h: number;
  shape?: 'pill' | 'circle' | 'card' | 'box';
  tone?: 'field' | 'text';
  grow?: boolean;
  style?: CSSProperties;
}) {
  return (
    <span
      className="sk"
      data-shape={shape}
      data-tone={tone}
      aria-hidden="true"
      style={{ width: shape === 'circle' ? h : (w ?? '100%'), height: h, flex: grow ? '1 1 auto' : undefined, ...style }}
    />
  );
}
