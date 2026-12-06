import { Canvas, Group, LinearGradient, Path, vec } from '@shopify/react-native-skia';
import { useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState, type ReactNode } from 'react';
import {
  useWindowDimensions,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { backgrounds } from '@repo/design';

import { StatusBarScrim, usePageContentTop } from '@/components/ui/page';
import { FieldTexture } from '@/components/home/field-art';
import { DESIGN_WIDTH, fieldTones } from '@/components/home/field-geometry';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { useHomeLook } from '@/lib/theme/home-look';
import { useMotionClock } from '@/lib/theme/motion-clock';

/** How far the field's corners curve down into the sides below its flat edge. */
export const FIELD_CORNER = 34;

/** The flat edge at `edge` whose corners curve down into the sides (tokens.md § Home field and hero). */
export function fieldPath(width: number, edge: number) {
  const c = FIELD_CORNER;
  return `M0,0 L0,${edge + c} Q0,${edge} ${c},${edge} L${width - c},${edge} Q${width},${edge} ${width},${edge + c} L${width},0 Z`;
}

/**
 * Home's field: the theme's one-hue gradient with the chosen background drawn on it (still grain by
 * default), from the top of the scroll to a flat edge at `edge`. It scrolls with the content behind
 * the header, hero and wallet strip. A moving background runs only while `running` (the page has
 * focus) and holds still under Reduce Motion.
 */
export function HomeField({ edge, running = true }: { edge: number; running?: boolean }) {
  const tokens = useThemeTokens();
  const { background } = useHomeLook();
  const reduceMotion = useReducedMotion();
  const clock = useMotionClock(running && backgrounds[background].moving);
  const { width } = useWindowDimensions();
  const height = edge + FIELD_CORNER;
  const path = fieldPath(width, edge);
  const scale = width / DESIGN_WIDTH;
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
        <FieldTexture
          background={background}
          tones={fieldTones(tokens)}
          area={{ width, height }}
          transform={[{ scale }]}
          fh={height / scale}
          clock={clock}
          still={reduceMotion}
        />
      </Group>
    </Canvas>
  );
}

/**
 * A page whose top sits on a field (Home and today's summary on the Home field, a wallet on its
 * own colour): the field's flat edge sits `gap` under the band laid out with `onBandLayout`, and the
 * status bar takes `barStyle` while the field is under it and the page's colour once it has gone. Pass `backdrop` to `Page`, `onScroll`
 * to its `PageScroll`, and render `statusBar`.
 */
export function useFieldBand(
  gap: number,
  draw: (edge: number, focused: boolean) => ReactNode = (edge, focused) => (
    <HomeField
      edge={edge}
      running={focused}
    />
  ),
  barStyle?: 'light' | 'dark',
) {
  const tokens = useThemeTokens();
  // A pale field (Peach and Oat in light mode) takes the dark status bar.
  const fieldBar = fieldTones(tokens).light ? 'dark' : 'light';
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
    backdrop: draw(bandBottom ? edge : contentTop + 440, focused),
    /** Whether the page has focus, for drawings that move only while it is seen. */
    focused,
    onBandLayout: (event: LayoutChangeEvent) => {
      const { y, height } = event.nativeEvent.layout;
      setBandBottom(y + height);
    },
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) =>
      setUnderField(event.nativeEvent.contentOffset.y < edge - insets.top),
    statusBar: (
      <>
        {focused && underField ? <StatusBar style={barStyle ?? fieldBar} /> : null}
        <StatusBarScrim shown={!underField} />
      </>
    ),
  };
}
