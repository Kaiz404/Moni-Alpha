import { layerMoves, motionCss, type FieldArt, type FieldTone, type MarkLayer, type MotionSpec, type NoiseLayer } from '@repo/design';
import type { CSSProperties, ReactNode } from 'react';

/**
 * Home's field backgrounds drawn from `@repo/design`'s field art, the spec the phone draws too.
 * `FieldSvg` draws layers into an SVG at their resting pose: the still marks, a tile, and every mark
 * under Reduce Motion. `LiveLayer` draws a moving layer as its own elements, each moving only by
 * `transform` and `opacity` (home-field.css), so the browser rasterises a mark once and the grain and
 * the gradient never repaint while it moves.
 */

const TONES: Record<FieldTone, string> = {
  lt: 'var(--color-field-grain-light)',
  dk: 'var(--color-field-grain-dark)',
  mid: 'var(--color-field-mid)',
  key: 'var(--color-mint-key)',
  line: 'var(--color-field-line)',
  on: 'var(--color-on-field)',
  keyTop: 'color-mix(in srgb, var(--color-field-top) 45%, var(--color-mint-key))',
  keyLight: 'color-mix(in srgb, var(--color-mint-key) 60%, white)',
};

const vars = (values: Record<string, string | number>) => values as CSSProperties;
const lerp = ([a, b]: readonly [number, number], p: number) => a + (b - a) * p;
const motionVars = (motion: MotionSpec) => vars(motionCss(motion));
const px = (n: number) => `${n.toFixed(1)}px`;

type Ids = { id: string };
type Layer<K extends MarkLayer['kind']> = Extract<MarkLayer, { kind: K }>;

function Noise({ id, layer, w, h }: Ids & { layer: NoiseLayer; w: number; h: number }) {
  const row = layer.channel === 'r' ? `${layer.gain} 0 0 0 ${layer.offset}` : `0 ${layer.gain} 0 0 ${layer.offset}`;
  return (
    <>
      <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency={`${layer.freqX} ${layer.freqY}`} numOctaves={layer.octaves} seed={layer.seed} stitchTiles="stitch" result="noise" />
        <feColorMatrix in="noise" type="matrix" values={`0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${row}`} result="mask" />
        <feFlood style={{ floodColor: TONES[layer.tone] }} result="tone" />
        <feComposite in="tone" in2="mask" operator="in" />
      </filter>
      <rect width={w} height={h} filter={`url(#${id})`} opacity={layer.opacity} />
    </>
  );
}

/** The noise a background lays over its marks. */
export function FieldNoise({ id, layers, w, h }: Ids & { layers: NoiseLayer[]; w: number; h: number }) {
  return layers.map((layer, i) => <Noise key={i} id={`${id}-n${i}`} layer={layer} w={w} h={h} />);
}

/** Layers in an SVG at their resting pose. */
export function FieldSvg({ id, layers, w, h }: Ids & { layers: MarkLayer[]; w: number; h: number }) {
  return layers.map((layer, i) => <StillLayer key={i} id={`${id}-l${i}`} layer={layer} w={w} h={h} />);
}

type Still<K extends MarkLayer['kind']> = Ids & { layer: Layer<K>; w: number; h: number };

function StillLayer({ layer, ...box }: Ids & { layer: MarkLayer; w: number; h: number }): ReactNode {
  switch (layer.kind) {
    case 'paths':
      return <StillPaths layer={layer} {...box} />;
    case 'reeds':
      return <Reeds layer={layer} {...box} />;
    case 'dots':
      return <Dots layer={layer} {...box} />;
    case 'ripples':
      return <StillRipples layer={layer} {...box} />;
    case 'blobs':
      return <StillBlobs layer={layer} {...box} />;
    case 'beams':
      return <StillBeams layer={layer} {...box} />;
    case 'leaves':
      return layer.items.map((leaf, i) => (
        <g key={i} transform={`translate(${leaf.x},${leaf.y}) rotate(${leaf.angle - leaf.sway + 2 * leaf.sway * leaf.motion.rest})`} opacity={leaf.opacity}>
          <Leaf leaf={leaf} veins={layer.veinTone} width={layer.veinWidth} />
        </g>
      ));
    case 'sweep':
      return <StillSweep layer={layer} {...box} />;
  }
}

function Paths({ layer }: { layer: Layer<'paths'> }) {
  const colour = TONES[layer.tone];
  return (
    <g style={layer.stroke ? { stroke: colour, fill: 'none' } : { fill: colour }} strokeWidth={layer.stroke} strokeLinecap={layer.round ? 'round' : undefined}>
      {layer.items.map((item, i) => (
        <path key={i} d={item.d} opacity={item.opacity} strokeWidth={item.width} />
      ))}
    </g>
  );
}

function StillPaths({ layer }: Still<'paths'>) {
  const shift = layer.drift ? layer.drift.dx * layer.drift.motion.rest : 0;
  return shift ? (
    <g transform={`translate(${shift},0)`}>
      <Paths layer={layer} />
    </g>
  ) : (
    <Paths layer={layer} />
  );
}

function Reeds({ id, layer, w, h }: Still<'reeds'>) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-g`} x1="0" x2="1" y1="0" y2="0">
          {layer.stops.map((stop) => (
            <stop key={stop.at} offset={stop.at} style={{ stopColor: TONES[stop.tone], stopOpacity: stop.alpha }} />
          ))}
        </linearGradient>
        <pattern id={`${id}-p`} width={layer.width} height="20" patternUnits="userSpaceOnUse">
          <rect width={layer.width} height="20" fill={`url(#${id}-g)`} />
        </pattern>
        <linearGradient id={`${id}-f`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="white" stopOpacity={layer.fade[0]} />
          <stop offset="1" stopColor="white" stopOpacity={layer.fade[1]} />
        </linearGradient>
        <mask id={`${id}-m`}>
          <rect width={w} height={h} fill={`url(#${id}-f)`} />
        </mask>
      </defs>
      <rect width={w} height={h} fill={`url(#${id}-p)`} mask={`url(#${id}-m)`} />
    </>
  );
}

function DotsBody({ layer }: { layer: Layer<'dots'> }) {
  return layer.items.map((dot, i) => <circle key={i} cx={dot.x.toFixed(1)} cy={dot.y.toFixed(1)} r={dot.r} opacity={dot.opacity === 1 ? undefined : dot.opacity.toFixed(2)} />);
}

function Dots({ layer }: Still<'dots'>) {
  const opacity = layer.twinkle ? lerp([layer.twinkle.from, layer.twinkle.to], layer.twinkle.motion.rest) : undefined;
  return (
    <g style={{ fill: TONES[layer.tone] }} opacity={opacity}>
      <DotsBody layer={layer} />
    </g>
  );
}

function StillRipples({ layer }: Still<'ripples'>) {
  return layer.items.map((ring, i) => {
    const p = ring.motion.rest;
    const opacity = lerp(layer.opacity, p);
    if (!opacity) return null;
    const scale = lerp(layer.scale, p);
    return <circle key={i} cx={ring.x} cy={ring.y} r={layer.r * scale} strokeWidth={layer.stroke * scale} opacity={opacity} style={{ stroke: TONES[layer.tone], fill: 'none' }} />;
  });
}

function StillBlobs({ id, layer }: Still<'blobs'>) {
  return (
    <>
      <defs>
        <filter id={`${id}-b`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation={layer.blur} />
        </filter>
      </defs>
      <g filter={`url(#${id}-b)`}>
        {layer.items.map((blob, i) => {
          const p = blob.motion?.rest ?? 0;
          return <circle key={i} cx={blob.x + blob.dx * p} cy={blob.y + blob.dy * p} r={blob.r * (1 + layer.grow * p)} opacity={blob.opacity} style={{ fill: TONES[blob.tone] }} />;
        })}
      </g>
    </>
  );
}

/** One beam in field space: its gradient, its blur and its turn about its top centre. */
function BeamShape({ id, layer, beam }: Ids & { layer: Layer<'beams'>; beam: Layer<'beams'>['items'][number] }) {
  const colour = TONES[beam.tone];
  return (
    <>
      <defs>
        <filter id={`${id}-b`} x="-80%" y="-20%" width="260%" height="140%">
          <feGaussianBlur stdDeviation={layer.blur} />
        </filter>
        <linearGradient id={`${id}-g`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" style={{ stopColor: colour, stopOpacity: 0 }} />
          <stop offset="0.35" style={{ stopColor: colour, stopOpacity: layer.peak }} />
          <stop offset="1" style={{ stopColor: colour, stopOpacity: 0 }} />
        </linearGradient>
      </defs>
      <rect
        x={beam.x}
        y={beam.y}
        width={beam.w}
        height={beam.h}
        rx={beam.w / 2}
        fill={`url(#${id}-g)`}
        transform={`rotate(${beam.rot} ${beam.x + beam.w / 2} ${beam.y})`}
        filter={`url(#${id}-b)`}
      />
    </>
  );
}

function StillBeams({ id, layer, w }: Still<'beams'>) {
  return (
    <g opacity={layer.opacity}>
      {layer.items.map((beam, i) => {
        const p = beam.motion.rest;
        return (
          <g key={i} transform={`translate(${w / 2 + lerp(layer.sway.x, p)},0) skewX(${lerp(layer.sway.skew, p)}) translate(${-w / 2},0)`} opacity={lerp(layer.sway.opacity, p)}>
            <BeamShape id={`${id}-${i}`} layer={layer} beam={beam} />
          </g>
        );
      })}
    </g>
  );
}

function Leaf({ leaf, veins, width }: { leaf: Layer<'leaves'>['items'][number]; veins: FieldTone; width: number }) {
  return (
    <>
      <path d={leaf.blade} style={{ fill: TONES[leaf.tone] }} />
      <path d={leaf.veins} style={{ stroke: TONES[veins], fill: 'none' }} strokeWidth={width} />
    </>
  );
}

function StillSweep({ id, layer }: Still<'sweep'>) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-g`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="white" stopOpacity="0" />
          <stop offset="0.5" stopColor="white" stopOpacity={layer.peak} />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
      </defs>
      {layer.items.map((streak, i) => (
        <g key={i} transform={`translate(${lerp([layer.from, layer.to], streak.motion.rest)},0) skewX(${layer.skew})`} opacity={streak.opacity}>
          <rect x="0" y={layer.y} width={streak.width} height={layer.height} fill={`url(#${id}-g)`} />
        </g>
      ))}
    </>
  );
}

/** A moving layer as its own elements, posed at rest; home-field.css runs each one. */
/** `strength` is the background's mark opacity, folded into each element so no wrapper needs an offscreen pass. */
export function LiveLayer({ id, layer, w, h, strength }: Ids & { layer: MarkLayer; w: number; h: number; strength: number }): ReactNode {
  switch (layer.kind) {
    case 'paths':
      return layer.drift ? <LiveDrift layer={layer} drift={layer.drift} w={w} h={h} strength={strength} /> : null;
    case 'dots':
      return layer.twinkle ? <LiveTwinkle layer={layer} twinkle={layer.twinkle} w={w} h={h} strength={strength} /> : null;
    case 'ripples':
      return layer.items.map((ring, i) => <LiveRipple key={i} layer={layer} ring={ring} strength={strength} />);
    case 'blobs':
      return layer.items.map((blob, i) => (blob.motion ? <LiveBlob key={i} layer={layer} blob={blob} motion={blob.motion} strength={strength} /> : null));
    case 'beams':
      return layer.items.map((beam, i) => <LiveBeam key={i} id={`${id}-${i}`} layer={layer} beam={beam} w={w} strength={strength * layer.opacity} />);
    case 'leaves':
      return layer.items.map((leaf, i) => <LiveLeaf key={i} layer={layer} leaf={leaf} strength={strength} />);
    case 'sweep':
      return layer.items.map((streak, i) => <LiveStreak key={i} layer={layer} streak={streak} strength={strength} />);
    case 'reeds':
      return null;
  }
}

function LiveDrift({ layer, drift, h, w, strength }: { layer: Layer<'paths'>; drift: NonNullable<Layer<'paths'>['drift']>; w: number; h: number; strength: number }) {
  return (
    <svg
      className="fx fx-drift"
      width={w + Math.abs(drift.dx)}
      height={h}
      style={vars({ ...motionCss(drift.motion), '--dx': px(drift.dx), opacity: strength, transform: `translateX(${px(drift.dx * drift.motion.rest)})` })}
    >
      <Paths layer={layer} />
    </svg>
  );
}

function LiveTwinkle({ layer, twinkle, w, h, strength }: { layer: Layer<'dots'>; twinkle: NonNullable<Layer<'dots'>['twinkle']>; w: number; h: number; strength: number }) {
  const range = [twinkle.from * strength, twinkle.to * strength] as const;
  return (
    <svg
      className="fx fx-twinkle"
      width={w}
      height={h}
      style={vars({ ...motionCss(twinkle.motion), '--from': range[0], '--to': range[1], fill: TONES[layer.tone], opacity: lerp(range, twinkle.motion.rest) })}
    >
      <DotsBody layer={layer} />
    </svg>
  );
}

/** A ring that grows from a tenth of its size, its stroke with it, and fades out. */
function LiveRipple({ layer, ring, strength }: { layer: Layer<'ripples'>; ring: Layer<'ripples'>['items'][number]; strength: number }) {
  const size = 2 * (layer.r + layer.stroke);
  return (
    <svg
      className="fx fx-ripple"
      width={size}
      height={size}
      style={{
        ...motionVars(ring.motion),
        ...vars({ '--s0': layer.scale[0], '--s1': layer.scale[1], '--o0': layer.opacity[0] * strength, '--o1': layer.opacity[1] * strength }),
        left: px(ring.x - size / 2),
        top: px(ring.y - size / 2),
        transform: `scale(${lerp(layer.scale, ring.motion.rest)})`,
        opacity: lerp(layer.opacity, ring.motion.rest) * strength,
      }}
    >
      <circle cx={size / 2} cy={size / 2} r={layer.r} strokeWidth={layer.stroke} style={{ stroke: TONES[layer.tone], fill: 'none' }} />
    </svg>
  );
}

/** A soft blob blurred once by CSS; only its box moves. */
function LiveBlob({ layer, blob, motion, strength }: { layer: Layer<'blobs'>; blob: Layer<'blobs'>['items'][number]; motion: MotionSpec; strength: number }) {
  const p = motion.rest;
  return (
    <div
      className="fx fx-lava"
      style={{
        ...motionVars(motion),
        ...vars({ '--dx': px(blob.dx), '--dy': px(blob.dy), '--grow': 1 + layer.grow }),
        left: px(blob.x - blob.r),
        top: px(blob.y - blob.r),
        width: px(2 * blob.r),
        height: px(2 * blob.r),
        transform: p ? `translate(${px(blob.dx * p)}, ${px(blob.dy * p)}) scale(${1 + layer.grow * p})` : undefined,
      }}
    >
      <div className="fx-blob" style={{ background: TONES[blob.tone], opacity: blob.opacity * strength, filter: `blur(${layer.blur}px)` }} />
    </div>
  );
}

/** A beam rasterised once in its own box, swaying about the field's top centre. */
function LiveBeam({ id, layer, beam, w, strength }: Ids & { layer: Layer<'beams'>; beam: Layer<'beams'>['items'][number]; w: number; strength: number }) {
  const turn = (beam.rot * Math.PI) / 180;
  const [cx, cy] = [beam.x + beam.w / 2, beam.y];
  const corners = [
    [beam.x, beam.y],
    [beam.x + beam.w, beam.y],
    [beam.x, beam.y + beam.h],
    [beam.x + beam.w, beam.y + beam.h],
  ].map(([x = 0, y = 0]) => [cx + (x - cx) * Math.cos(turn) - (y - cy) * Math.sin(turn), cy + (x - cx) * Math.sin(turn) + (y - cy) * Math.cos(turn)] as const);
  const pad = 3 * layer.blur;
  const left = Math.min(...corners.map(([x]) => x)) - pad;
  const top = Math.min(...corners.map(([, y]) => y)) - pad;
  const width = Math.max(...corners.map(([x]) => x)) + pad - left;
  const height = Math.max(...corners.map(([, y]) => y)) + pad - top;
  const p = beam.motion.rest;
  const { sway } = layer;
  return (
    <svg
      className="fx fx-aurora"
      width={width}
      height={height}
      viewBox={`${left} ${top} ${width} ${height}`}
      style={{
        ...motionVars(beam.motion),
        ...vars({ '--x0': px(sway.x[0]), '--x1': px(sway.x[1]), '--k0': `${sway.skew[0]}deg`, '--k1': `${sway.skew[1]}deg`, '--o0': sway.opacity[0] * strength, '--o1': sway.opacity[1] * strength }),
        left: px(left),
        top: px(top),
        transformOrigin: `${px(w / 2 - left)} ${px(-top)}`,
        transform: `translateX(${px(lerp(sway.x, p))}) skewX(${lerp(sway.skew, p)}deg)`,
        opacity: lerp(sway.opacity, p) * strength,
      }}
    >
      <BeamShape id={id} layer={layer} beam={beam} />
    </svg>
  );
}

/** A leaf in a box of its own, turning about its base. */
function LiveLeaf({ layer, leaf, strength }: { layer: Layer<'leaves'>; leaf: Layer<'leaves'>['items'][number]; strength: number }) {
  const pad = layer.veinWidth;
  const width = 2 * (leaf.half + pad);
  const height = leaf.length + 2 * pad;
  return (
    <svg
      className="fx fx-sway"
      width={width}
      height={height}
      viewBox={`${-leaf.half - pad} ${-leaf.length - pad} ${width} ${height}`}
      style={{
        ...motionVars(leaf.motion),
        ...vars({ '--a': `${leaf.angle}deg`, '--r': `${leaf.sway}deg` }),
        left: px(leaf.x - width / 2),
        top: px(leaf.y - leaf.length - pad),
        transformOrigin: `50% ${px(leaf.length + pad)}`,
        transform: `rotate(${leaf.angle - leaf.sway + 2 * leaf.sway * leaf.motion.rest}deg)`,
        opacity: leaf.opacity * strength,
      }}
    >
      <Leaf leaf={leaf} veins={layer.veinTone} width={layer.veinWidth} />
    </svg>
  );
}

function LiveStreak({ layer, streak, strength }: { layer: Layer<'sweep'>; streak: Layer<'sweep'>['items'][number]; strength: number }) {
  return (
    <div
      className="fx fx-sweep"
      style={{
        ...motionVars(streak.motion),
        ...vars({ '--from': px(layer.from), '--to': px(layer.to), '--skew': `${layer.skew}deg` }),
        top: px(layer.y),
        width: px(streak.width),
        height: px(layer.height),
        opacity: streak.opacity * strength,
        transformOrigin: `0 ${px(-layer.y)}`,
        transform: `translateX(${px(lerp([layer.from, layer.to], streak.motion.rest))}) skewX(${layer.skew}deg)`,
        background: `linear-gradient(90deg, rgb(255 255 255 / 0), rgb(255 255 255 / ${layer.peak}), rgb(255 255 255 / 0))`,
      }}
    />
  );
}

/** The moving layers of a background, which the field draws on their own; the rest go in its SVG. */
export function splitLayers(art: FieldArt) {
  return { still: art.layers.filter((layer) => !layerMoves(layer)), moving: art.layers.filter(layerMoves) };
}
