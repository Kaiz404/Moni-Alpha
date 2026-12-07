import { Canvas, Group, LinearGradient, Path, vec } from '@shopify/react-native-skia';
import { useFocusEffect } from 'expo-router';
import { LinearGradient as ViewGradient } from 'expo-linear-gradient';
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
import { layerMoves } from '@repo/design';

import { StatusBarScrim, usePageContentTop } from '@/components/ui/page';
import { FieldMarks, FieldNoise, useFieldArt } from '@/components/home/field-art';
import { DESIGN_WIDTH, useFieldTones } from '@/components/home/field-geometry';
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
 * focus and the field is in view) and holds its still pose under Reduce Motion. Its moving marks get
 * a canvas of their own between the still ones and the grain, so a frame redraws only what moves.
 */
export function HomeField({ edge, running = true }: { edge: number; running?: boolean }) {
  const tokens = useThemeTokens();
  const { background } = useHomeLook();
  const reduceMotion = useReducedMotion();
  const { width } = useWindowDimensions();
  const height = edge + FIELD_CORNER;
  const path = fieldPath(width, edge);
  const scale = width / DESIGN_WIDTH;
  const fh = height / scale;
  const art = useFieldArt(background, fh);
  const moving = art.layers.filter(layerMoves);
  const clock = useMotionClock(running && moving.length > 0);
  const tones = useFieldTones();
  const marks = {
    tones,
    transform: [{ scale }],
    opacity: art.markOpacity,
    fh,
    clock,
    still: reduceMotion,
  };
  const noise = (
    <FieldNoise
      layers={art.noise}
      tones={tones}
      area={{ width, height }}
      strength={art.markOpacity}
    />
  );
  const style = { position: 'absolute', left: 0, top: 0, width, height } as const;
  return (
    <>
      {/* Skia's first frame can come seconds after a sign-in; until then this holds the field's
          colours, so the white text and the light status bar icons never sit on Cream. */}
      <ViewGradient
        pointerEvents="none"
        colors={[tokens.fieldTop, tokens.fieldBottom]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: (edge + 40) / edge }}
        style={{ position: 'absolute', left: 0, top: 0, width, height: edge }}
      />
      <Canvas
        pointerEvents="none"
        style={style}
      >
        <Path path={path}>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(0, edge + 40)}
            colors={[tokens.fieldTop, tokens.fieldBottom]}
          />
        </Path>
        <Group clip={path}>
          <FieldMarks
            layers={moving.length ? art.layers.filter((layer) => !layerMoves(layer)) : art.layers}
            {...marks}
          />
          {moving.length ? null : noise}
        </Group>
      </Canvas>
      {moving.length ? (
        <>
          <Canvas
            pointerEvents="none"
            style={style}
          >
            <Group clip={path}>
              <FieldMarks
                layers={moving}
                {...marks}
              />
            </Group>
          </Canvas>
          <Canvas
            pointerEvents="none"
            style={style}
          >
            <Group clip={path}>{noise}</Group>
          </Canvas>
        </>
      ) : null}
    </>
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
  draw: (edge: number, running: boolean) => ReactNode = (edge, running) => (
    <HomeField
      edge={edge}
      running={running}
    />
  ),
  barStyle?: 'light' | 'dark',
) {
  // A pale field (Peach and Oat in light mode) takes the dark status bar.
  const fieldBar = useFieldTones().light ? 'dark' : 'light';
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
  const running = focused && underField;
  return {
    backdrop: draw(bandBottom ? edge : contentTop + 440, running),
    /** The page has focus and the field is in view, for drawings that move only while they are seen. */
    running,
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
