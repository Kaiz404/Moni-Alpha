import { View } from 'react-native';
import { useUniwind } from 'uniwind';

import {
  BRAND_COLORS,
  WORDMARK,
} from '@/components/brand/mascot-art.generated';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';

type WordmarkProps = {
  /** Font size; the line box is the same height. */
  size: number;
  /** The drawn round i-dot: Deep mint on light grounds, Mint key on dark ones. */
  dot?: boolean;
  /** The word colour; defaults to the text colour. */
  color?: string;
  /** The i-dot's colour where neither default shows, such as the theme's key on the Mint field. */
  dotColor?: string;
};

/** "monicat" in Funnel Display Bold, lowercase, left to right on a right-to-left phone too. The cat never goes inside it. */
export function Wordmark({
  size,
  dot = true,
  color,
  dotColor,
}: WordmarkProps) {
  const dark = useUniwind().theme === 'dark';
  const tokens = useThemeTokens();
  const style = {
    color: color ?? tokens.foreground,
    fontSize: size,
    lineHeight: size,
    letterSpacing: size * WORDMARK.tracking,
  };
  const d = size * WORDMARK.dot;

  return (
    <View
      className="flex-row"
      style={{ direction: 'ltr' }}
      accessible
      accessibilityRole="text"
      accessibilityLabel="MoniCat"
    >
      <Text
        className="font-display-bold"
        style={style}
      >
        {dot ? 'mon' : 'monicat'}
      </Text>
      {dot ? (
        <>
          <View>
            <Text
              className="font-display-bold"
              style={style}
            >
              ı
            </Text>
            <View
              style={{
                position: 'absolute',
                left: '50%',
                top: size * WORDMARK.dotTop,
                width: d,
                height: d,
                marginLeft: -d / 2,
                borderRadius: d / 2,
                backgroundColor:
                  dotColor ??
                  (dark
                    ? BRAND_COLORS.mintKey
                    : BRAND_COLORS.deepMint),
              }}
            />
          </View>
          <Text
            className="font-display-bold"
            style={style}
          >
            cat
          </Text>
        </>
      ) : null}
    </View>
  );
}
