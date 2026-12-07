import { View } from 'react-native';

import { Mascot } from '@/components/brand/mascot';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { withAlpha } from '@/lib/theme/glyph-on';

/** The rings as shares of the outermost, outermost first, as OB5-01 draws them. */
const RINGS = [1, 0.79, 0.59, 0.4];

type CatRingsProps = {
  /** The outermost ring's diameter; the cat is a third of it. */
  size: number;
};

/** Moni in its rings on the Mint field (OB5-01, OB5-02). The cream cat, since the green one sinks into the field. */
export function CatRings({ size }: CatRingsProps) {
  const tokens = useThemeTokens();
  return (
    <View
      className="items-center justify-center"
      style={{ width: size, height: size }}
    >
      {RINGS.map((share, index) => (
        <View
          key={share}
          className="absolute rounded-full"
          style={{
            width: size * share,
            height: size * share,
            backgroundColor: withAlpha(tokens.onField, index === 0 ? 0.08 : 0.06),
          }}
        />
      ))}
      <Mascot
        alive
        interactive
        mood="happy"
        variant="dark"
        size={Math.round(size * 0.32)}
      />
    </View>
  );
}
