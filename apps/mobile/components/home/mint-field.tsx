import {
  Canvas,
  ColorMatrix,
  FractalNoise,
  Group,
  LinearGradient,
  Path,
  Rect,
  vec,
} from '@shopify/react-native-skia';
import { useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState, type ReactNode } from 'react';
import {
  useWindowDimensions,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StatusBarScrim, usePageContentTop } from '@/components/ui/page';
import { useThemeTokens } from '@/hooks/use-theme-tokens';

/** How far the field's corners curve down into the sides below its flat edge. */
export const FIELD_CORNER = 34;

/** The flat edge at `edge` whose corners curve down into the sides (tokens.md § Home field and hero). */
export function fieldPath(width: number, edge: number) {
  const c = FIELD_CORNER;
  return `M0,0 L0,${edge + c} Q0,${edge} ${c},${edge} L${width - c},${edge} Q${width},${edge} ${width},${edge + c} L${width},0 Z`;
}

/** The board's layers show at 0.17; on the phone a grain is about 3 pixels wide, so it goes softer. */
const GRAIN_STRENGTH = 0.13;

/**
 * Noise's red or green channel as alpha, GRAIN_STRENGTH × (3.2 × noise − 1.45), in `hex`. The strength
 * is in the matrix because Skia applies a paint's opacity before its colour filter, and this matrix
 * ignores the alpha it is given: an `opacity` on the Rect or a Group has no effect.
 */
function grainMatrix(hex: string, channel: 'red' | 'green') {
  const n = parseInt(hex.slice(1, 7), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const gain = 3.2 * GRAIN_STRENGTH;
  const alpha = channel === 'red' ? [gain, 0, 0, 0] : [0, gain, 0, 0];
  return [0, 0, 0, 0, r!, 0, 0, 0, 0, g!, 0, 0, 0, 0, b!, ...alpha, -1.45 * GRAIN_STRENGTH];
}

/**
 * Home's Mint field: a one-hue gradient with a still tone-on-tone grain, from the top of the scroll
 * to a flat edge at `edge`. It scrolls with the content behind the header, hero and wallet strip.
 */
export function MintField({ edge }: { edge: number }) {
  const tokens = useThemeTokens();
  const { width } = useWindowDimensions();
  const height = edge + FIELD_CORNER;
  const path = fieldPath(width, edge);
  return (
    <Canvas
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, top: 0, width, height }}
    >
      <Path path={path}>
        <LinearGradient
          start={vec(0, 0)}
          end={vec(0, edge + 40)}
          colors={[tokens.fieldTop, tokens.fieldBottom]}
        />
      </Path>
      <Group clip={path}>
        <Rect
          x={0}
          y={0}
          width={width}
          height={height}
        >
          <FractalNoise
            freqX={0.9}
            freqY={0.9}
            octaves={2}
            seed={3}
            tileWidth={width}
            tileHeight={height}
          />
          <ColorMatrix matrix={grainMatrix(tokens.fieldGrainLight, 'red')} />
        </Rect>
        <Rect
          x={0}
          y={0}
          width={width}
          height={height}
        >
          <FractalNoise
            freqX={0.75}
            freqY={0.75}
            octaves={2}
            seed={9}
            tileWidth={width}
            tileHeight={height}
          />
          <ColorMatrix matrix={grainMatrix(tokens.fieldGrainDark, 'green')} />
        </Rect>
      </Group>
    </Canvas>
  );
}

/**
 * A page whose top sits on a field (Home and today's summary on the Mint field, a wallet on its
 * own colour): the field's flat edge sits `gap` under the band laid out with `onBandLayout`, and the
 * status bar takes `barStyle` while the field is under it and the page's colour once it has gone. Pass `backdrop` to `Page`, `onScroll`
 * to its `PageScroll`, and render `statusBar`.
 */
export function useFieldBand(
  gap: number,
  draw: (edge: number) => ReactNode = (edge) => <MintField edge={edge} />,
  barStyle: 'light' | 'dark' = 'light',
) {
  const contentTop = usePageContentTop();
  const insets = useSafeAreaInsets();
  const [bandBottom, setBandBottom] = useState(0);
  const [underField, setUnderField] = useState(true);
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  // The content starts 12 under the header row.
  const edge = contentTop - 12 + bandBottom + gap;
  return {
    backdrop: draw(bandBottom ? edge : contentTop + 440),
    onBandLayout: (event: LayoutChangeEvent) => {
      const { y, height } = event.nativeEvent.layout;
      setBandBottom(y + height);
    },
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) =>
      setUnderField(event.nativeEvent.contentOffset.y < edge - insets.top),
    statusBar: (
      <>
        {focused && underField ? <StatusBar style={barStyle} /> : null}
        <StatusBarScrim shown={!underField} />
      </>
    ),
  };
}
