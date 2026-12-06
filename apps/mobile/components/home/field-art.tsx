import {
  BlurMask,
  Circle,
  ColorMatrix,
  FractalNoise,
  Group,
  Image,
  LinearGradient,
  Mask,
  Path,
  Rect,
  RoundedRect,
  useTexture,
  vec,
  type Transforms3d,
} from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { fieldArt, motionProgress, type BackgroundId, type MarkLayer, type MotionSpec, type NoiseLayer } from '@repo/design';

import { DESIGN_WIDTH, toneColour, type FieldTones } from '@/components/home/field-geometry';
import { withAlpha } from '@/lib/theme/glyph-on';

/** The board's grain layers show at 0.17; on the phone a grain is about 3 pixels wide, so it goes softer. */
const PHONE_NOISE = 0.13 / 0.17;

/**
 * Noise's red or green channel as alpha, `scale` × (`gain` × noise + `offset`), in `hex`. The strength
 * is in the matrix because Skia applies a paint's opacity before its colour filter, and this matrix
 * ignores the alpha it is given: an `opacity` on the Rect or a Group has no effect.
 */
export function noiseMatrix(hex: string, channel: 'r' | 'g', scale: number, gain: number, offset: number) {
  const n = parseInt(hex.slice(1, 7), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const k = gain * scale;
  const alpha = channel === 'r' ? [k, 0, 0, 0] : [0, k, 0, 0];
  return [0, 0, 0, 0, r!, 0, 0, 0, 0, g!, 0, 0, 0, 0, b!, ...alpha, offset * scale];
}

type Area = { width: number; height: number };

/** A background laid out on the boards' 390-wide field, `fh` tall. */
export function useFieldArt(background: BackgroundId, fh: number) {
  return useMemo(() => fieldArt(background, DESIGN_WIDTH, fh), [background, fh]);
}

/** The noise a background lays over its marks, in screen space so a grain keeps its size, at `strength`. */
export function FieldNoise({ layers, tones, area, strength }: { layers: NoiseLayer[]; tones: FieldTones; area: Area; strength: number }) {
  return layers.map((layer, i) => (
    <Rect
      key={i}
      x={0}
      y={0}
      width={area.width}
      height={area.height}
    >
      <FractalNoise
        freqX={layer.freqX}
        freqY={layer.freqY}
        octaves={layer.octaves}
        seed={layer.seed}
        tileWidth={area.width}
        tileHeight={area.height}
      />
      <ColorMatrix
        matrix={noiseMatrix(toneColour(tones, layer.tone), layer.channel, layer.opacity * strength * PHONE_NOISE, layer.gain, layer.offset)}
      />
    </Rect>
  ));
}

type Motion = {
  clock: SharedValue<number>;
  /** Draw each moving mark at its resting pose. */
  still: boolean;
};

type MarksProps = Motion & {
  layers: MarkLayer[];
  tones: FieldTones;
  /** Maps the boards' 390-wide space onto the screen. */
  transform: Transforms3d;
  opacity: number;
  fh: number;
};

/** A background's marks in the boards' space. */
export function FieldMarks({ layers, transform, opacity, ...props }: MarksProps) {
  if (!layers.length) return null;
  return (
    <Group
      transform={transform}
      opacity={opacity}
    >
      {layers.map((layer, i) => (
        <Layer
          key={i}
          layer={layer}
          {...props}
        />
      ))}
    </Group>
  );
}

export type FieldTextureProps = Motion & {
  background: BackgroundId;
  tones: FieldTones;
  /** The drawing's size on screen; noise is laid out in it, so a grain keeps its size. */
  area: Area;
  transform: Transforms3d;
  /** The field's height in the boards' space. */
  fh: number;
  /** Extra strength for small previews, as the drawer's tiles add 0.3. */
  boost?: number;
};

/** One Home background whole, marks then noise, as the drawer's still tiles draw it. Draw it inside the field's clip. */
export function FieldTexture({ background, tones, area, transform, fh, clock, still, boost = 0 }: FieldTextureProps) {
  const art = useFieldArt(background, fh);
  const strength = Math.min(1, art.markOpacity + boost);
  return (
    <>
      <FieldMarks
        layers={art.layers}
        tones={tones}
        transform={transform}
        opacity={strength}
        fh={fh}
        clock={clock}
        still={still}
      />
      <FieldNoise
        layers={art.noise}
        tones={tones}
        area={area}
        strength={strength}
      />
    </>
  );
}

type LayerProps<K extends MarkLayer['kind']> = Motion & { layer: Extract<MarkLayer, { kind: K }>; tones: FieldTones; fh: number };
type Item<K extends MarkLayer['kind']> = LayerProps<K>['layer'] extends { items: (infer T)[] } ? T : never;

function Layer({ layer, ...props }: Motion & { layer: MarkLayer; tones: FieldTones; fh: number }) {
  switch (layer.kind) {
    case 'paths':
      return <Paths layer={layer} {...props} />;
    case 'reeds':
      return <Reeds layer={layer} {...props} />;
    case 'dots':
      return <Dots layer={layer} {...props} />;
    case 'ripples':
      return <Ripples layer={layer} {...props} />;
    case 'blobs':
      return <Blobs layer={layer} {...props} />;
    case 'beams':
      return <Beams layer={layer} {...props} />;
    case 'leaves':
      return <Leaves layer={layer} {...props} />;
    case 'sweep':
      return <Sweep layer={layer} {...props} />;
  }
}

// Worklets capture what they call when they are defined, so each helper comes before its callers.
function lerp(range: readonly [number, number], p: number) {
  'worklet';
  return range[0] + (range[1] - range[0]) * p;
}

function radians(degrees: number) {
  'worklet';
  return (degrees * Math.PI) / 180;
}

/** Where `motion` is, 0 to 1, or its resting pose when still. */
function useProgress({ clock, still }: Motion, motion: MotionSpec | undefined) {
  return useDerivedValue(() => (!motion ? 0 : still ? motion.rest : motionProgress(clock.get(), motion)));
}

function Paths({ layer, tones, clock, still }: LayerProps<'paths'>) {
  const colour = toneColour(tones, layer.tone);
  const progress = useProgress({ clock, still }, layer.drift?.motion);
  const dx = layer.drift?.dx ?? 0;
  const drift = useDerivedValue(() => [{ translateX: dx * progress.get() }]);
  return (
    <Group transform={drift}>
      {layer.items.map((item, i) => (
        <Path
          key={i}
          path={item.d}
          color={colour}
          opacity={item.opacity}
          {...(layer.stroke
            ? { style: 'stroke' as const, strokeWidth: item.width ?? layer.stroke, strokeCap: layer.round ? ('round' as const) : undefined }
            : {})}
        />
      ))}
    </Group>
  );
}

function Reeds({ layer, tones, fh }: LayerProps<'reeds'>) {
  const columns = Math.ceil(DESIGN_WIDTH / layer.width);
  const colors = layer.stops.map((stop) => withAlpha(toneColour(tones, stop.tone), stop.alpha));
  const positions = layer.stops.map((stop) => stop.at);
  return (
    <Mask
      mask={
        <Rect x={0} y={0} width={DESIGN_WIDTH} height={fh}>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(0, fh)}
            colors={layer.fade.map((alpha) => `rgba(255,255,255,${alpha})`)}
          />
        </Rect>
      }
    >
      {Array.from({ length: columns }, (_, i) => (
        <Rect
          key={i}
          x={i * layer.width}
          y={0}
          width={layer.width}
          height={fh}
        >
          <LinearGradient
            start={vec(i * layer.width, 0)}
            end={vec((i + 1) * layer.width, 0)}
            colors={colors}
            positions={positions}
          />
        </Rect>
      ))}
    </Mask>
  );
}

function Dots({ layer, tones, clock, still }: LayerProps<'dots'>) {
  const colour = toneColour(tones, layer.tone);
  const progress = useProgress({ clock, still }, layer.twinkle?.motion);
  const range = layer.twinkle ? ([layer.twinkle.from, layer.twinkle.to] as const) : ([1, 1] as const);
  const opacity = useDerivedValue(() => lerp(range, progress.get()));
  return (
    <Group opacity={opacity}>
      {layer.items.map((dot, i) => (
        <Circle
          key={i}
          cx={dot.x}
          cy={dot.y}
          r={dot.r}
          color={colour}
          opacity={dot.opacity}
        />
      ))}
    </Group>
  );
}

function Ripples({ layer, tones, clock, still }: LayerProps<'ripples'>) {
  const colour = toneColour(tones, layer.tone);
  return layer.items.map((ring, i) => (
    <Ripple
      key={i}
      ring={ring}
      layer={layer}
      colour={colour}
      clock={clock}
      still={still}
    />
  ));
}

/** A ring that grows from a tenth of its size, its stroke with it, and fades out. */
function Ripple({ ring, layer, colour, ...motion }: Motion & { ring: Item<'ripples'>; layer: LayerProps<'ripples'>['layer']; colour: string }) {
  const progress = useProgress(motion, ring.motion);
  const r = useDerivedValue(() => layer.r * lerp(layer.scale, progress.get()));
  const strokeWidth = useDerivedValue(() => layer.stroke * lerp(layer.scale, progress.get()));
  const opacity = useDerivedValue(() => lerp(layer.opacity, progress.get()));
  return (
    <Circle
      cx={ring.x}
      cy={ring.y}
      r={r}
      color={colour}
      style="stroke"
      strokeWidth={strokeWidth}
      opacity={opacity}
    />
  );
}

function Blobs({ layer, tones, clock, still }: LayerProps<'blobs'>) {
  return layer.items.map((blob, i) => (
    <Blob
      key={i}
      blob={blob}
      layer={layer}
      colour={toneColour(tones, blob.tone)}
      clock={clock}
      still={still}
    />
  ));
}

function Blob({ blob, layer, colour, ...motion }: Motion & { blob: Item<'blobs'>; layer: LayerProps<'blobs'>['layer']; colour: string }) {
  const progress = useProgress(motion, blob.motion);
  const cx = useDerivedValue(() => blob.x + blob.dx * progress.get());
  const cy = useDerivedValue(() => blob.y + blob.dy * progress.get());
  const r = useDerivedValue(() => blob.r * (1 + layer.grow * progress.get()));
  return (
    <Circle
      cx={cx}
      cy={cy}
      r={r}
      color={colour}
      opacity={blob.opacity}
    >
      <BlurMask blur={layer.blur} style="normal" />
    </Circle>
  );
}

function Beams({ layer, tones, clock, still }: LayerProps<'beams'>) {
  return (
    <Group opacity={layer.opacity}>
      {layer.items.map((beam, i) => (
        <Beam
          key={i}
          beam={beam}
          layer={layer}
          colour={toneColour(tones, beam.tone)}
          clock={clock}
          still={still}
        />
      ))}
    </Group>
  );
}

/** A beam is drawn once into a texture twice the boards' size, so its blur is worked out once and only the picture moves. */
const BEAM_TEXTURE_SCALE = 2;

function Beam({ beam, layer, colour, ...motion }: Motion & { beam: Item<'beams'>; layer: LayerProps<'beams'>['layer']; colour: string }) {
  const pad = layer.blur * 3;
  const box = { width: beam.w + 2 * pad, height: beam.h + 2 * pad };
  const texture = useTexture(
    <Group transform={[{ scale: BEAM_TEXTURE_SCALE }]}>
      <RoundedRect
        x={pad}
        y={pad}
        width={beam.w}
        height={beam.h}
        r={beam.w / 2}
      >
        <LinearGradient
          start={vec(0, pad)}
          end={vec(0, pad + beam.h)}
          colors={[withAlpha(colour, 0), withAlpha(colour, layer.peak), withAlpha(colour, 0)]}
          positions={[0, 0.35, 1]}
        />
        <BlurMask blur={layer.blur} style="normal" />
      </RoundedRect>
    </Group>,
    { width: box.width * BEAM_TEXTURE_SCALE, height: box.height * BEAM_TEXTURE_SCALE },
    [colour, beam.w, beam.h, pad, layer.peak],
  );
  const progress = useProgress(motion, beam.motion);
  const { sway } = layer;
  // Sways about the top centre of the field.
  const transform = useDerivedValue(() => [
    { translateX: DESIGN_WIDTH / 2 + lerp(sway.x, progress.get()) },
    { skewX: radians(lerp(sway.skew, progress.get())) },
    { translateX: -DESIGN_WIDTH / 2 },
  ]);
  const opacity = useDerivedValue(() => lerp(sway.opacity, progress.get()));
  return (
    <Group
      transform={transform}
      opacity={opacity}
    >
      <Group
        origin={{ x: beam.x + beam.w / 2, y: beam.y }}
        transform={[{ rotate: radians(beam.rot) }]}
      >
        <Image
          image={texture}
          x={beam.x - pad}
          y={beam.y - pad}
          width={box.width}
          height={box.height}
          fit="fill"
        />
      </Group>
    </Group>
  );
}

function Leaves({ layer, tones, clock, still }: LayerProps<'leaves'>) {
  const veins = toneColour(tones, layer.veinTone);
  return layer.items.map((leaf, i) => (
    <SwayingLeaf
      key={i}
      leaf={leaf}
      blade={toneColour(tones, leaf.tone)}
      veins={veins}
      veinWidth={layer.veinWidth}
      clock={clock}
      still={still}
    />
  ));
}

function SwayingLeaf({ leaf, blade, veins, veinWidth, ...motion }: Motion & { leaf: Item<'leaves'>; blade: string; veins: string; veinWidth: number }) {
  const progress = useProgress(motion, leaf.motion);
  const transform = useDerivedValue(() => [
    { translateX: leaf.x },
    { translateY: leaf.y },
    { rotate: radians(leaf.angle - leaf.sway + 2 * leaf.sway * progress.get()) },
  ]);
  return (
    <Group
      transform={transform}
      opacity={leaf.opacity}
    >
      <Path
        path={leaf.blade}
        color={blade}
      />
      <Path
        path={leaf.veins}
        color={veins}
        style="stroke"
        strokeWidth={veinWidth}
      />
    </Group>
  );
}

function Sweep({ layer, clock, still }: LayerProps<'sweep'>) {
  return layer.items.map((streak, i) => (
    <Streak
      key={i}
      streak={streak}
      layer={layer}
      clock={clock}
      still={still}
    />
  ));
}

function Streak({ streak, layer, ...motion }: Motion & { streak: Item<'sweep'>; layer: LayerProps<'sweep'>['layer'] }) {
  const progress = useProgress(motion, streak.motion);
  const transform = useDerivedValue(() => [{ translateX: lerp([layer.from, layer.to], progress.get()) }, { skewX: radians(layer.skew) }]);
  return (
    <Group
      transform={transform}
      opacity={streak.opacity}
    >
      <Rect x={0} y={layer.y} width={streak.width} height={layer.height}>
        <LinearGradient
          start={vec(0, 0)}
          end={vec(streak.width, 0)}
          colors={['rgba(255,255,255,0)', `rgba(255,255,255,${layer.peak})`, 'rgba(255,255,255,0)']}
        />
      </Rect>
    </Group>
  );
}
