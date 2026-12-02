import { bubbleGlyph, duotoneOnColour, duotonePlainOpacity, duotoneViewBox, iconNames } from '@repo/design';
import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';

import { IconSymbol, type IconSymbolName } from '@/components/ui/icon-symbol';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { glyphOn, isDarkGlyph } from '@/lib/theme/glyph-on';

type CategoryIconProps = {
  icon: string | null | undefined;
  /** The solid colour the icon sits on; null on Sand, Paper or any theme surface. */
  on: string | null;
  size?: number;
  /** The line's colour where the surface doesn't settle it. */
  color?: string;
  /** `icon` is a wallet's or a control's, whose names overlap the category catalogue: draw it in MDI. */
  mdi?: boolean;
};

const interfaceIcons: ReadonlySet<string> = new Set(iconNames);
const isInterfaceIcon = (name: string) => interfaceIcons.has(name);

/** The one drawing of a category's icon: Phosphor Duotone, by the MDI name its row stores. */
export const CategoryIcon = memo(function CategoryIcon({ icon, on, size = 20, color, mdi = false }: CategoryIconProps) {
  const tokens = useThemeTokens();
  const line = color ?? (on ? glyphOn(on) : tokens.foreground);
  if (mdi)
    return (
      <IconSymbol
        color={line}
        name={(icon || 'shape-outline') as IconSymbolName}
        size={size}
      />
    );
  const drawn = bubbleGlyph(icon, isInterfaceIcon);
  if (drawn.set === 'interface')
    return (
      <IconSymbol
        color={line}
        name={drawn.name as IconSymbolName}
        size={size}
      />
    );
  const paper = on !== null && isDarkGlyph(line);
  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${duotoneViewBox} ${duotoneViewBox}`}
    >
      <Path
        d={drawn.glyph.tone}
        fill={paper ? duotoneOnColour.fill : line}
        fillOpacity={paper ? duotoneOnColour.opacity : duotonePlainOpacity}
      />
      <Path
        d={drawn.glyph.line}
        fill={line}
      />
    </Svg>
  );
});
