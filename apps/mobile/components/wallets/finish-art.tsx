import {
  ColorMatrix,
  FractalNoise,
  Group,
  LinearGradient,
  Mask,
  Path,
  RadialGradient,
  Rect,
  vec,
} from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import type { WalletFinish } from '@repo/design';

import { mixHex, withAlpha } from '@/lib/theme/glyph-on';
import { cubicBezier, easeInOut } from '@/lib/theme/motion-clock';

/** The card's two soft blobs in its 148 by 96 box: White at 42% top right, Black at 12% bottom right. */
export const WALLET_BLOBS = {
  width: 148,
  height: 96,
  light: 'M92,-18 C122,-26 162,-6 158,30 C155,58 128,62 112,50 C96,38 70,40 66,18 C63,2 74,-12 92,-18 Z',
  lightColor: '#ffffff',
  lightOpacity: 0.42,
  dark: 'M108,70 C126,58 160,64 162,88 C164,112 132,118 112,110 C94,103 92,80 108,70 Z',
  darkColor: '#000000',
  darkOpacity: 0.12,
} as const;

const INK = '#17181a';
/** Holo's spectrum: the catalogue's Pink, Lemon, Mint, Sky and Lilac, back to Pink. */
const HOLO = ['#fc7aaf', '#fadc35', '#7cd76c', '#68cbfb', '#9a76f8', '#fc7aaf'];

/** A CSS linear-gradient's line for `degrees` over a `w` by `h` box at `x`, `y`. */
export function cssGradientLine(degrees: number, w: number, h: number, x = 0, y = 0) {
  'worklet';
  const a = (degrees * Math.PI) / 180;
  const dx = Math.sin(a);
  const dy = -Math.cos(a);
  const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
  const cx = x + w / 2;
  const cy = y + h / 2;
  return { start: { x: cx - dx * half, y: cy - dy * half }, end: { x: cx + dx * half, y: cy + dy * half } };
}

export type FinishArtProps = {
  finish: WalletFinish;
  /** The wallet's own colour, #RRGGBB. */
  color: string;
  width: number;
  height: number;
  clock: SharedValue<number>;
};

/**
 * What a finish draws over a wallet's solid colour, for its Home card, its Edit wallet swatch and its
 * wallet page band (custom-r1/gen.py `finish_layer`). Draw it inside a Canvas or a clip of the card.
 */
export function FinishArt({ finish, color, width: w, height: h, clock }: FinishArtProps) {
  switch (finish) {
    case 'soft':
      return <Soft width={w} height={h} />;
    case 'plain':
      return null;
    case 'glow':
      return <Glow color={color} width={w} height={h} />;
    case 'grain':
      return <CardGrain width={w} height={h} />;
    case 'stripes':
      return <Stripes color={color} width={w} height={h} />;
    case 'dots':
      return <Dots width={w} height={h} />;
    case 'shine':
      return (
        <>
          <Soft width={w} height={h} />
          <CardSweep width={w} height={h} clock={clock} />
        </>
      );
    case 'holo':
      return <Holo width={w} height={h} clock={clock} />;
  }
}

function Soft({ width, height }: { width: number; height: number }) {
  return (
    <Group transform={[{ scaleX: width / WALLET_BLOBS.width }, { scaleY: height / WALLET_BLOBS.height }]}>
      <Path
        path={WALLET_BLOBS.light}
        color={WALLET_BLOBS.lightColor}
        opacity={WALLET_BLOBS.lightOpacity}
      />
      <Path
        path={WALLET_BLOBS.dark}
        color={WALLET_BLOBS.darkColor}
        opacity={WALLET_BLOBS.darkOpacity}
      />
    </Group>
  );
}

/** A light corner at the top right, deepening to a darker edge (an ellipse 120% wide, 140% tall). */
function Glow({ color, width, height }: { color: string; width: number; height: number }) {
  const rx = width * 1.2;
  const squash = (height * 1.4) / rx;
  return (
    <Group transform={[{ translateX: width }, { scaleY: squash }, { translateX: -width }]}>
      <Rect x={0} y={0} width={width} height={height / squash}>
        <RadialGradient
          c={vec(width, 0)}
          r={rx}
          colors={[mixHex(color, '#ffffff', 0.55), withAlpha(color, 0), withAlpha(mixHex(color, '#000000', 0.22), 0.9)]}
          positions={[0, 0.45, 1]}
        />
      </Rect>
    </Group>
  );
}

/** Fine Ink grain and a soft sheen from the top left. */
function CardGrain({ width, height }: { width: number; height: number }) {
  const sheen = cssGradientLine(160, width, height);
  return (
    <>
      <Rect x={0} y={0} width={width} height={height}>
        <FractalNoise freqX={0.85} freqY={0.85} octaves={2} tileWidth={width} tileHeight={height} />
        <ColorMatrix matrix={[0, 0, 0, 0, 0.09, 0, 0, 0, 0, 0.09, 0, 0, 0, 0, 0.1, 0, 0, 0, 0.55 * 0.55, 0]} />
      </Rect>
      <Rect x={0} y={0} width={width} height={height}>
        <LinearGradient
          start={sheen.start}
          end={sheen.end}
          colors={['rgba(255,255,255,0.18)', 'rgba(255,255,255,0)']}
          positions={[0, 0.7]}
        />
      </Rect>
    </>
  );
}

/** Pale diagonal bands at 135°, 9 wide on a 148 card with a 4 wider gap. */
function Stripes({ color, width, height }: { color: string; width: number; height: number }) {
  const band = Math.max(8, Math.round((width / 148) * 9));
  const period = band * 2 + 4;
  const a = (135 * Math.PI) / 180;
  const [dx, dy] = [Math.sin(a), -Math.cos(a)];
  const tint = withAlpha(mixHex(color, '#ffffff', 0.6), 0.55);
  const edge = band / period;
  return (
    <Rect x={0} y={0} width={width} height={height}>
      <LinearGradient
        start={vec(0, 0)}
        end={vec(dx * period, dy * period)}
        colors={[tint, tint, 'rgba(0,0,0,0)', 'rgba(0,0,0,0)']}
        positions={[0, edge, edge, 1]}
        mode="repeat"
      />
    </Rect>
  );
}

/** An Ink dot grid that fades out from the top right. */
function Dots({ width, height }: { width: number; height: number }) {
  const grid = Math.max(10, Math.round((width / 148) * 11));
  const path = useMemo(() => {
    let d = '';
    for (let y = grid / 2; y < height + grid; y += grid) {
      for (let x = grid / 2; x < width + grid; x += grid) {
        d += `M${x - 1.9},${y} a1.9,1.9 0 1,0 3.8,0 a1.9,1.9 0 1,0 -3.8,0 `;
      }
    }
    return d;
  }, [grid, width, height]);
  const fade = cssGradientLine(200, width, height);
  return (
    <Mask
      mask={
        <Rect x={0} y={0} width={width} height={height}>
          <LinearGradient
            start={fade.start}
            end={fade.end}
            colors={['rgba(0,0,0,1)', 'rgba(0,0,0,0)']}
            positions={[0, 0.75]}
          />
        </Rect>
      }
    >
      <Path
        path={path}
        color={withAlpha(INK, 0.22)}
      />
    </Mask>
  );
}

/** A light streak crosses the card in the first 40% of every 5 s. */
function CardSweep({ width, height, clock }: { width: number; height: number; clock: SharedValue<number> }) {
  const streak = Math.max(28, Math.round(width * 0.28));
  const transform = useDerivedValue(() => {
    const p = (clock.get() % 5) / 5;
    const share = p < 0.4 ? -1.6 + 4.2 * cubicBezier(0.45, 0, 0.2, 1, p / 0.4) : 2.6;
    return [
      { translateX: share * streak + streak / 2 },
      { translateY: height / 2 },
      { skewX: (-20 * Math.PI) / 180 },
      { translateX: -streak / 2 },
      { translateY: -height / 2 },
    ];
  });
  return (
    <Group transform={transform}>
      <Rect x={0} y={-height * 0.2} width={streak} height={height * 1.4}>
        <LinearGradient
          start={vec(0, 0)}
          end={vec(streak, 0)}
          colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']}
        />
      </Rect>
    </Group>
  );
}

/** A slow iridescent drift in soft light, with a white bloom at the top right. */
function Holo({ width, height, clock }: { width: number; height: number; clock: SharedValue<number> }) {
  const x = useDerivedValue(() => {
    const p = (clock.get() % 6) / 6;
    return easeInOut(p < 0.5 ? p * 2 : (1 - p) * 2);
  });
  // background-size 300%: the gradient spans a box three times the card, slid by background-position.
  const start = useDerivedValue(() => cssGradientLine(115, width * 3, height * 3, -2 * width * x.get(), -height).start);
  const end = useDerivedValue(() => cssGradientLine(115, width * 3, height * 3, -2 * width * x.get(), -height).end);
  const rx = width * 0.9;
  const squash = (height * 1.2) / rx;
  return (
    <>
      <Rect x={0} y={0} width={width} height={height} blendMode="softLight" opacity={0.9}>
        <LinearGradient start={start} end={end} colors={HOLO} />
      </Rect>
      <Group transform={[{ translateX: width * 0.85 }, { scaleY: squash }, { translateX: -width * 0.85 }]}>
        <Rect x={0} y={0} width={width} height={height / squash}>
          <RadialGradient
            c={vec(width * 0.85, 0)}
            r={rx}
            colors={['rgba(255,255,255,0.5)', 'rgba(255,255,255,0)']}
            positions={[0, 0.6]}
          />
        </Rect>
      </Group>
    </>
  );
}
