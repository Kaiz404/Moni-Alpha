import {
  BlurMask,
  Circle,
  ColorMatrix,
  FractalNoise,
  Group,
  LinearGradient,
  Mask,
  Path,
  Rect,
  RoundedRect,
  vec,
  type Transforms3d,
} from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import type { BackgroundId } from '@repo/design';

import {
  DESIGN_WIDTH,
  GRAIN_UNDER,
  REED_WIDTH,
  RIPPLE_RINGS,
  WAVE_PERIOD,
  auroraBeams,
  blobs,
  burstPath,
  contourLines,
  halftonePath,
  leaves,
  markOpacity,
  markTone,
  rippleCentres,
  ringsPath,
  stars,
  waveLines,
  type FieldTones,
} from '@/components/home/field-geometry';
import { withAlpha } from '@/lib/theme/glyph-on';
import { cubicBezier, pingPong } from '@/lib/theme/motion-clock';

/** The board's grain layers show at 0.17; on the phone a grain is about 3 pixels wide, so it goes softer. */
export const GRAIN_STRENGTH = 0.13;
const PHONE_NOISE = GRAIN_STRENGTH / 0.17;

/**
 * Noise's red or green channel as alpha, `scale` × (`gain` × noise + `offset`), in `hex`. The strength
 * is in the matrix because Skia applies a paint's opacity before its colour filter, and this matrix
 * ignores the alpha it is given: an `opacity` on the Rect or a Group has no effect.
 */
export function noiseMatrix(hex: string, channel: 'red' | 'green', scale: number, gain = 3.2, offset = -1.45) {
  const n = parseInt(hex.slice(1, 7), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const k = gain * scale;
  const alpha = channel === 'red' ? [k, 0, 0, 0] : [0, k, 0, 0];
  return [0, 0, 0, 0, r!, 0, 0, 0, 0, g!, 0, 0, 0, 0, b!, ...alpha, offset * scale];
}

type Area = { width: number; height: number };

/** Backgrounds that are only the gradient and noise. */
const UNMARKED = new Set<BackgroundId>(['plain', 'grain', 'linen']);

function Noise({
  area,
  freqX,
  freqY,
  octaves,
  seed,
  matrix,
}: {
  area: Area;
  freqX: number;
  freqY: number;
  octaves: number;
  seed: number;
  matrix: number[];
}) {
  return (
    <Rect
      x={0}
      y={0}
      width={area.width}
      height={area.height}
    >
      <FractalNoise
        freqX={freqX}
        freqY={freqY}
        octaves={octaves}
        seed={seed}
        tileWidth={area.width}
        tileHeight={area.height}
      />
      <ColorMatrix matrix={matrix} />
    </Rect>
  );
}

/** Grain: two still tone-on-tone noise layers, light then dark, at `strength` of the field's own. */
function Grain({ area, tones, strength }: { area: Area; tones: FieldTones; strength: number }) {
  const scale = GRAIN_STRENGTH * strength;
  return (
    <>
      <Noise
        area={area}
        freqX={0.9}
        freqY={0.9}
        octaves={2}
        seed={3}
        matrix={noiseMatrix(tones.lt, 'red', scale)}
      />
      <Noise
        area={area}
        freqX={0.75}
        freqY={0.75}
        octaves={2}
        seed={9}
        matrix={noiseMatrix(tones.dk, 'green', scale)}
      />
    </>
  );
}

export type FieldTextureProps = {
  background: BackgroundId;
  tones: FieldTones;
  /** The drawing's size on screen; noise is laid out in it, so a grain keeps its size. */
  area: Area;
  /** Maps the boards' 390-wide space onto the screen. */
  transform: Transforms3d;
  /** The field's height in the boards' space. */
  fh: number;
  clock: SharedValue<number>;
  /** Draw the moving backgrounds in their resting pose (Reduce Motion, a tile in the drawer). */
  still: boolean;
  /** Extra strength for small previews, as the drawer's tiles add 0.3. */
  boost?: number;
};

/**
 * One Home background drawn over the field's gradient: its marks in the boards' space, then the
 * grain it lays over them in screen space. Draw it inside the field's clip.
 */
export function FieldTexture(props: FieldTextureProps) {
  const { background, tones, area, boost = 0 } = props;
  const marks = Math.min(1, markOpacity(background) + boost);
  const grain = GRAIN_UNDER[background];
  return (
    <>
      {UNMARKED.has(background) ? null : (
        <Group
          transform={props.transform}
          opacity={marks}
        >
          <Marks {...props} />
        </Group>
      )}
      {background === 'linen' ? (
        <Linen
          area={area}
          tones={tones}
          strength={marks}
        />
      ) : null}
      {grain ? (
        <Grain
          area={area}
          tones={tones}
          strength={(grain * marks) / 0.5}
        />
      ) : null}
    </>
  );
}

/** Linen's woven threads: long horizontal light fibres and vertical dark ones. */
function Linen({ area, tones, strength }: { area: Area; tones: FieldTones; strength: number }) {
  return (
    <>
      <Noise
        area={area}
        freqX={0.006}
        freqY={0.55}
        octaves={3}
        seed={4}
        matrix={noiseMatrix(tones.lt, 'red', 0.3 * strength * PHONE_NOISE, 2.6, -1.15)}
      />
      <Noise
        area={area}
        freqX={0.55}
        freqY={0.006}
        octaves={3}
        seed={7}
        matrix={noiseMatrix(tones.dk, 'red', 0.28 * strength * PHONE_NOISE, 2.6, -1.15)}
      />
    </>
  );
}

function Marks({ background, tones, fh, clock, still }: FieldTextureProps) {
  switch (background) {
    case 'plain':
    case 'grain':
    case 'linen':
      return null;
    case 'contour':
      return <Contour tones={tones} fh={fh} />;
    case 'reeded':
      return <Reeded tones={tones} fh={fh} />;
    case 'halftone':
      return (
        <Path
          path={halftonePath(fh)}
          color={markTone(tones)}
          opacity={0.55}
        />
      );
    case 'burst':
      return (
        <Path
          path={burstPath()}
          color={tones.lt}
          style="stroke"
          strokeWidth={5}
          strokeCap="round"
          opacity={0.32}
        />
      );
    case 'rings':
      return (
        <Path
          path={ringsPath(fh)}
          color={markTone(tones)}
          style="stroke"
          strokeWidth={15}
          opacity={0.13}
        />
      );
    case 'mesh':
    case 'lava':
      return (
        <Blobs
          tones={tones}
          clock={clock}
          still={still || background === 'mesh'}
        />
      );
    case 'waves':
      return <Waves tones={tones} fh={fh} clock={clock} />;
    case 'ripples':
      return <Ripples tones={tones} fh={fh} clock={clock} still={still} />;
    case 'leaves':
      return <Leaves tones={tones} fh={fh} clock={clock} />;
    case 'aurora':
      return <Aurora tones={tones} clock={clock} still={still} />;
    case 'shine':
      return <Sweep fh={fh} clock={clock} />;
    case 'stars':
      return <Stars tones={tones} fh={fh} clock={clock} still={still} />;
  }
}

function Contour({ tones, fh }: { tones: FieldTones; fh: number }) {
  const lines = useMemo(() => contourLines(fh), [fh]);
  return (
    <>
      {lines.map((line, i) => (
        <Path
          key={i}
          path={line.d}
          color={tones.lt}
          style="stroke"
          strokeWidth={line.width}
          opacity={line.opacity}
        />
      ))}
    </>
  );
}

function Reeded({ tones, fh }: { tones: FieldTones; fh: number }) {
  const columns = Math.ceil(DESIGN_WIDTH / REED_WIDTH);
  return (
    <Mask
      mask={
        <Rect x={0} y={0} width={DESIGN_WIDTH} height={fh}>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(0, fh)}
            colors={['rgba(255,255,255,1)', 'rgba(255,255,255,0.35)']}
          />
        </Rect>
      }
    >
      {Array.from({ length: columns }, (_, i) => (
        <Rect
          key={i}
          x={i * REED_WIDTH}
          y={0}
          width={REED_WIDTH}
          height={fh}
        >
          <LinearGradient
            start={vec(i * REED_WIDTH, 0)}
            end={vec((i + 1) * REED_WIDTH, 0)}
            colors={[withAlpha(tones.lt, 0.55), withAlpha(tones.mid, 0), withAlpha(tones.dk, 0.65)]}
            positions={[0, 0.45, 1]}
          />
        </Rect>
      ))}
    </Mask>
  );
}

function Blobs({ tones, clock, still }: { tones: FieldTones; clock: SharedValue<number>; still: boolean }) {
  return (
    <>
      {blobs(tones).map((blob, i) => (
        <Blob key={i} blob={blob} clock={clock} still={still} />
      ))}
    </>
  );
}

function Blob({
  blob,
  clock,
  still,
}: {
  blob: ReturnType<typeof blobs>[number];
  clock: SharedValue<number>;
  still: boolean;
}) {
  const e = useDerivedValue(() => (still ? 0 : pingPong(clock.get(), blob.period, blob.delay)));
  const cx = useDerivedValue(() => blob.x + blob.dx * e.get());
  const cy = useDerivedValue(() => blob.y + blob.dy * e.get());
  const r = useDerivedValue(() => blob.r * (1 + 0.18 * e.get()));
  return (
    <Circle
      cx={cx}
      cy={cy}
      r={r}
      color={blob.color}
      opacity={blob.opacity}
    >
      <BlurMask blur={46} style="normal" />
    </Circle>
  );
}

function Waves({ tones, fh, clock }: { tones: FieldTones; fh: number; clock: SharedValue<number> }) {
  const lines = useMemo(() => waveLines(fh), [fh]);
  const drift = useDerivedValue(() => [{ translateX: -WAVE_PERIOD * ((clock.get() % 16) / 16) }]);
  return (
    <Group transform={drift}>
      {lines.map((line, i) => (
        <Path
          key={i}
          path={line.d}
          color={tones.lt}
          style="stroke"
          strokeWidth={1.4}
          opacity={line.opacity}
        />
      ))}
    </Group>
  );
}

function Ripples({ tones, fh, clock, still }: { tones: FieldTones; fh: number; clock: SharedValue<number>; still: boolean }) {
  const colour = markTone(tones);
  return (
    <>
      {rippleCentres(fh).map(([cx, cy], n) => (
        <Group key={n}>
          {RIPPLE_RINGS.map((r, i) => (
            <Circle
              key={r}
              cx={cx}
              cy={cy}
              r={r}
              color={colour}
              style="stroke"
              strokeWidth={1.3}
              opacity={0.3 - i * 0.045}
            />
          ))}
          {still
            ? null
            : [0, 1].map((j) => (
                <Spreading
                  key={j}
                  cx={cx}
                  cy={cy}
                  colour={colour}
                  delay={n * 1.1 + j * 2.5}
                  clock={clock}
                />
              ))}
        </Group>
      ))}
    </>
  );
}

/** A ring that grows from a tenth to 150 and fades out every 5 s. */
function Spreading({ cx, cy, colour, delay, clock }: { cx: number; cy: number; colour: string; delay: number; clock: SharedValue<number> }) {
  const p = useDerivedValue(() => cubicBezier(0.2, 0.6, 0.4, 1, ((clock.get() + delay) % 5) / 5));
  const r = useDerivedValue(() => 150 * (0.1 + 0.9 * p.get()));
  const opacity = useDerivedValue(() => 0.5 * (1 - p.get()));
  return (
    <Circle
      cx={cx}
      cy={cy}
      r={r}
      color={colour}
      style="stroke"
      strokeWidth={1.6}
      opacity={opacity}
    />
  );
}

function Leaves({ tones, fh, clock }: { tones: FieldTones; fh: number; clock: SharedValue<number> }) {
  const all = useMemo(() => leaves(fh), [fh]);
  return (
    <>
      {all.map((leaf, i) => (
        <SwayingLeaf key={i} leaf={leaf} tones={tones} clock={clock} />
      ))}
    </>
  );
}

function SwayingLeaf({ leaf, tones, clock }: { leaf: ReturnType<typeof leaves>[number]; tones: FieldTones; clock: SharedValue<number> }) {
  // CSS `alternate`: -sway to +sway over one period, then back.
  const transform = useDerivedValue(() => {
    const u = pingPong(clock.get(), leaf.period * 2, leaf.delay);
    const degrees = leaf.angle - leaf.sway + 2 * leaf.sway * u;
    return [{ translateX: leaf.x }, { translateY: leaf.y }, { rotate: (degrees * Math.PI) / 180 }];
  });
  return (
    <Group
      transform={transform}
      opacity={leaf.opacity}
    >
      <Path
        path={leaf.blade}
        color={tones[leaf.tone]}
      />
      <Path
        path={leaf.veins}
        color={tones.mid}
        style="stroke"
        strokeWidth={2.2}
      />
    </Group>
  );
}

function Aurora({ tones, clock, still }: { tones: FieldTones; clock: SharedValue<number>; still: boolean }) {
  return (
    <Group opacity={0.75}>
      {auroraBeams(tones).map((beam, i) => (
        <Beam key={i} beam={beam} clock={clock} still={still} />
      ))}
    </Group>
  );
}

function Beam({
  beam,
  clock,
  still,
}: {
  beam: ReturnType<typeof auroraBeams>[number];
  clock: SharedValue<number>;
  still: boolean;
}) {
  const e = useDerivedValue(() => (still ? 0.5 : pingPong(clock.get(), beam.period, beam.delay)));
  // Sways about the top centre of the field: translateX(-26 → 34), skewX(-6° → 6°).
  const sway = useDerivedValue(() => [
    { translateX: DESIGN_WIDTH / 2 - 26 + 60 * e.get() },
    { skewX: ((-6 + 12 * e.get()) * Math.PI) / 180 },
    { translateX: -DESIGN_WIDTH / 2 },
  ]);
  const opacity = useDerivedValue(() => 0.35 + 0.6 * e.get());
  const pivot = { x: beam.x + beam.w / 2, y: beam.y };
  return (
    <Group
      transform={sway}
      opacity={opacity}
    >
      <Group
        origin={pivot}
        transform={[{ rotate: (beam.rot * Math.PI) / 180 }]}
      >
        <RoundedRect
          x={beam.x}
          y={beam.y}
          width={beam.w}
          height={beam.h}
          r={beam.w / 2}
        >
          <LinearGradient
            start={vec(0, beam.y)}
            end={vec(0, beam.y + beam.h)}
            colors={[withAlpha(beam.color, 0), withAlpha(beam.color, 0.9), withAlpha(beam.color, 0)]}
            positions={[0, 0.35, 1]}
          />
          <BlurMask blur={14} style="normal" />
        </RoundedRect>
      </Group>
    </Group>
  );
}

/** Shine: a light streak crosses the field in the first 45% of every 7 s, then rests off screen. */
function Sweep({ fh, clock }: { fh: number; clock: SharedValue<number> }) {
  return (
    <>
      <Streak fh={fh} width={150} lead={0} opacity={1} clock={clock} />
      <Streak fh={fh} width={40} lead={0.35} opacity={0.7} clock={clock} />
    </>
  );
}

function Streak({ fh, width, lead, opacity, clock }: { fh: number; width: number; lead: number; opacity: number; clock: SharedValue<number> }) {
  const transform = useDerivedValue(() => {
    const p = ((clock.get() + lead) % 7) / 7;
    const x = p < 0.45 ? -300 + 940 * cubicBezier(0.45, 0, 0.2, 1, p / 0.45) : 640;
    return [{ translateX: x }, { skewX: (-22 * Math.PI) / 180 }];
  });
  return (
    <Group
      transform={transform}
      opacity={opacity}
    >
      <Rect x={0} y={-100} width={width} height={fh + 200}>
        <LinearGradient
          start={vec(0, 0)}
          end={vec(width, 0)}
          colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.34)', 'rgba(255,255,255,0)']}
        />
      </Rect>
    </Group>
  );
}

function Stars({ tones, fh, clock, still }: { tones: FieldTones; fh: number; clock: SharedValue<number>; still: boolean }) {
  const all = useMemo(() => stars(fh), [fh]);
  return (
    <>
      {all.map((star, i) =>
        star.twinkle && !still ? (
          <Twinkle key={i} star={star} twinkle={star.twinkle} colour={tones.on} clock={clock} />
        ) : (
          <Circle
            key={i}
            cx={star.x}
            cy={star.y}
            r={star.r}
            color={tones.on}
            opacity={star.opacity}
          />
        ),
      )}
    </>
  );
}

function Twinkle({
  star,
  twinkle,
  colour,
  clock,
}: {
  star: { x: number; y: number; r: number };
  twinkle: { period: number; delay: number };
  colour: string;
  clock: SharedValue<number>;
}) {
  const opacity = useDerivedValue(() => 0.12 + 0.83 * pingPong(clock.get(), twinkle.period, twinkle.delay));
  return (
    <Circle
      cx={star.x}
      cy={star.y}
      r={star.r}
      color={colour}
      opacity={opacity}
    />
  );
}
