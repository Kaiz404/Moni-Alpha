import type { BackgroundId } from '@repo/design';
import type { CSSProperties, ReactNode } from 'react';

/**
 * Home's field backgrounds, ported from the Customisation canvas (custom-r1/gen2.py, surface-r5/gen.py). Each
 * draws in the field's own tones: `--color-field-grain-light` and `-dark` are the canvas's light and dark tones,
 * `--color-field-line` the one a line texture uses. Shapes keep their size on a wide field; only their places
 * spread with the width. Moving ones animate in field.css, inside prefers-reduced-motion: no-preference.
 */

const LIGHT = 'var(--color-field-grain-light)';
const DARK = 'var(--color-field-grain-dark)';
const LINE = 'var(--color-field-line)';
const MID = 'var(--color-field-mid)';
const KEY = 'var(--color-mint-key)';

/** How strongly each texture shows over the gradient; the rest draw at half. */
const STRENGTH: Partial<Record<BackgroundId, number>> = {
  reeded: 0.8,
  halftone: 0.9,
  burst: 0.8,
  rings: 1,
  mesh: 1,
  lava: 1,
  aurora: 1,
  shine: 1,
  stars: 1,
};

function random(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const vars = (values: Record<string, string | number>) => values as CSSProperties;

type Box = { id: string; w: number; h: number };

function Noise({ id, color, channel, frequency, seed, opacity, w, h, alpha = '3.2 0 0 0 -1.45', octaves = 2 }: {
  id: string;
  color: string;
  channel: 'R' | 'G';
  frequency: string;
  seed: number;
  opacity: number;
  w: number;
  h: number;
  alpha?: string;
  octaves?: number;
}) {
  const [gain, , , , offset] = alpha.split(' ');
  const row = channel === 'R' ? `${gain} 0 0 0 ${offset}` : `0 ${gain} 0 0 ${offset}`;
  return (
    <>
      <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency={frequency} numOctaves={octaves} seed={seed} stitchTiles="stitch" result="noise" />
        <feColorMatrix in="noise" type="matrix" values={`0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${row}`} result="mask" />
        <feFlood style={{ floodColor: color }} result="tone" />
        <feComposite in="tone" in2="mask" operator="in" />
      </filter>
      <rect width={w} height={h} filter={`url(#${id})`} opacity={opacity} />
    </>
  );
}

/** Today's field grain: two noise layers in the field's light and dark tones. */
function Grain({ id, w, h, strength = 1 }: Box & { strength?: number }) {
  return (
    <>
      <Noise id={`${id}-gl`} color={LIGHT} channel="R" frequency="0.9" seed={3} opacity={0.34 * strength} w={w} h={h} />
      <Noise id={`${id}-gd`} color={DARK} channel="G" frequency="0.75" seed={9} opacity={0.34 * strength} w={w} h={h} />
    </>
  );
}

function Linen({ id, w, h }: Box) {
  return (
    <>
      <Noise id={`${id}-lh`} color={LIGHT} channel="R" frequency="0.006 0.55" seed={4} opacity={0.3} w={w} h={h} alpha="2.6 0 0 0 -1.15" octaves={3} />
      <Noise id={`${id}-lv`} color={DARK} channel="R" frequency="0.55 0.006" seed={7} opacity={0.28} w={w} h={h} alpha="2.6 0 0 0 -1.15" octaves={3} />
      <Grain id={`${id}-g`} w={w} h={h} strength={0.5} />
    </>
  );
}

function sine(y0: number, amp: number, period: number, phase: number, x0: number, x1: number, step = 4): string {
  const points: string[] = [];
  for (let x = x0; x <= x1; x += step) points.push(`${points.length ? 'L' : 'M'}${x},${(y0 + amp * Math.sin((2 * Math.PI * x) / period + phase)).toFixed(1)}`);
  return points.join(' ');
}

function Waves({ id, w, h }: Box) {
  const period = 156;
  const count = Math.floor(h / 20) + 2;
  return (
    <>
      <g className="fx-drift" style={vars({ '--dx': `-${period}px`, '--t': '16s' })}>
        {Array.from({ length: count }, (_, i) => (
          <path
            key={i}
            d={sine(14 + i * 20, 4 + 3 * Math.sin(i * 0.7), period, i * 0.55, 0, w + period)}
            stroke={LIGHT}
            strokeWidth={1.4}
            fill="none"
            opacity={0.18 + 0.16 * (i / count)}
          />
        ))}
      </g>
      <Grain id={id} w={w} h={h} strength={0.3} />
    </>
  );
}

function Contour({ id, w, h }: Box) {
  const k = h / 560;
  const sx = w / 390;
  const paths: ReactNode[] = [];
  for (const [cx, cy, n, phase] of [
    [330 * sx, 80, 9, 0.3],
    [40, 460 * k, 8, 1.7],
    [215 * sx, 300 * k, 4, 2.6],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const r0 = 18 + i * 24;
      const points: string[] = [];
      for (let step = 0; step <= 72; step++) {
        const th = (step / 72) * 2 * Math.PI;
        const r = r0 * (1 + 0.13 * Math.sin(3 * th + phase + i * 0.18) + 0.07 * Math.sin(5 * th - phase * 2));
        points.push(`${points.length ? 'L' : 'M'}${(cx + r * Math.cos(th)).toFixed(1)},${(cy + r * 0.82 * Math.sin(th)).toFixed(1)}`);
      }
      const strong = i % 4 === 3;
      paths.push(<path key={`${cx}-${i}`} d={`${points.join(' ')} Z`} stroke={LIGHT} strokeWidth={strong ? 1.6 : 1} fill="none" opacity={strong ? 0.26 : 0.16} />);
    }
  }
  return (
    <>
      {paths}
      <Grain id={id} w={w} h={h} strength={0.4} />
    </>
  );
}

function Ripples({ id, w, h }: Box) {
  const k = h / 560;
  const sx = w / 390;
  return (
    <>
      {(
        [
          [308 * sx, 112],
          [64, 330 * k],
          [250 * sx, 452 * k],
        ] as const
      ).map(([cx, cy], n) => (
        <g key={n} stroke={LINE} fill="none">
          {[14, 32, 54, 80, 110, 144].map((r, i) => (
            <circle key={r} cx={cx} cy={cy} r={r} strokeWidth={1.3} opacity={0.3 - i * 0.045} />
          ))}
          {[0, 1].map((j) => (
            <circle key={`ripple-${j}`} className="fx-ripple" style={vars({ '--t': '5s', '--d': `-${(n * 1.1 + j * 2.5).toFixed(1)}s` })} cx={cx} cy={cy} r={150} strokeWidth={1.6} opacity={0} />
          ))}
        </g>
      ))}
      <Grain id={id} w={w} h={h} strength={0.4} />
    </>
  );
}

function leafShape(length: number, width: number) {
  const L = length;
  const w = width;
  const blade = `M0,0 C${w},${-L * 0.22} ${w * 0.95},${-L * 0.72} 0,${-L} C${-w * 0.95},${-L * 0.72} ${-w},${-L * 0.22} 0,0 Z`;
  let veins = '';
  for (let j = 1; j < 9; j++) {
    const y = -L * (0.12 + j * 0.095);
    const half = w * 0.95 * Math.sin(Math.PI * (0.12 + j * 0.095)) ** 0.8;
    veins += `M0,${y.toFixed(1)} L${half.toFixed(1)},${(y - L * 0.07).toFixed(1)} M0,${y.toFixed(1)} L${(-half).toFixed(1)},${(y - L * 0.07).toFixed(1)} `;
  }
  return { blade, veins: `${veins}M0,0 L0,${(-L * 0.96).toFixed(1)}` };
}

function Leaves({ id, w, h }: Box) {
  const k = h / 560;
  const sx = w / 390;
  const size = Math.max(k, 0.7);
  const spec = [
    [410, 20, -118, 270, 70, DARK, 0.55, 1.6],
    [405, 200, -70, 230, 58, DARK, 0.45, 2.0],
    [-20, 360, 62, 250, 62, DARK, 0.5, 1.8],
    [-14, 110, 104, 210, 50, LIGHT, 0.1, 2.2],
    [320, 560, -18, 250, 60, DARK, 0.4, 1.4],
    [90, 560, 24, 190, 48, LIGHT, 0.09, 2.4],
    [240, -20, 160, 180, 46, LIGHT, 0.08, 1.8],
  ] as const;
  return (
    <>
      {spec.map(([x0, y0, angle, length, width, tone, opacity, sway], n) => {
        const x = x0 > 195 ? w - (390 - x0) : x0 * Math.min(sx, 1);
        const y = y0 * k;
        const { blade, veins } = leafShape(length * size, width * size);
        return (
          <g
            key={n}
            className="fx-sway"
            style={vars({ transformOrigin: `${x}px ${y}px`, '--r': `${sway}deg`, '--t': `${(5.5 + n * 0.7).toFixed(1)}s`, '--d': `-${(n * 1.3).toFixed(1)}s` })}
          >
            <g transform={`translate(${x},${y}) rotate(${angle})`} opacity={opacity}>
              <path d={blade} fill={tone} />
              <path d={veins} stroke={MID} strokeWidth={2.2} fill="none" />
            </g>
          </g>
        );
      })}
      <Grain id={id} w={w} h={h} strength={0.4} />
    </>
  );
}

function Reeded({ id, w, h }: Box) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-rg`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" style={{ stopColor: LIGHT, stopOpacity: 0.55 }} />
          <stop offset="0.45" style={{ stopColor: MID, stopOpacity: 0 }} />
          <stop offset="1" style={{ stopColor: DARK, stopOpacity: 0.65 }} />
        </linearGradient>
        <pattern id={`${id}-rp`} width="15" height="20" patternUnits="userSpaceOnUse">
          <rect width="15" height="20" fill={`url(#${id}-rg)`} />
        </pattern>
        <linearGradient id={`${id}-rf`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="white" stopOpacity="1" />
          <stop offset="1" stopColor="white" stopOpacity="0.35" />
        </linearGradient>
        <mask id={`${id}-rm`}>
          <rect width={w} height={h} fill={`url(#${id}-rf)`} />
        </mask>
      </defs>
      <rect width={w} height={h} fill={`url(#${id}-rp)`} mask={`url(#${id}-rm)`} />
    </>
  );
}

function Halftone({ w, h }: Box) {
  const step = 13;
  const dots: ReactNode[] = [];
  for (let j = 0; j <= Math.floor(h / step); j++) {
    for (let i = 0; i <= Math.ceil(w / step); i++) {
      const x = i * step + (j % 2 ? step / 2 : 0);
      const y = j * step;
      const d = Math.hypot((w - x) / Math.max(w, 390), (y / h) * 0.9);
      const r = Math.max(0, 3.4 * (1 - d / 1.05));
      if (r > 0.35) dots.push(<circle key={`${i}-${j}`} cx={x.toFixed(1)} cy={y} r={r.toFixed(2)} />);
    }
  }
  return (
    <g fill={LINE} opacity={0.55}>
      {dots}
    </g>
  );
}

function Burst({ id, w, h }: Box) {
  const next = random(7);
  const cx = w - 78;
  const cy = 92;
  return (
    <>
      <g stroke={LIGHT} strokeWidth={5} strokeLinecap="round" opacity={0.32}>
        {Array.from({ length: 84 }, (_, i) => {
          const a = (i / 84) * 2 * Math.PI + (next() * 0.06 - 0.03);
          const r0 = 46 + next() * 70 + (i % 3) * 40;
          const length = 12 + next() * 18;
          return (
            <line
              key={i}
              x1={(cx + r0 * Math.cos(a)).toFixed(1)}
              y1={(cy + r0 * Math.sin(a)).toFixed(1)}
              x2={(cx + (r0 + length) * Math.cos(a)).toFixed(1)}
              y2={(cy + (r0 + length) * Math.sin(a)).toFixed(1)}
            />
          );
        })}
      </g>
      <Grain id={id} w={w} h={h} strength={0.4} />
    </>
  );
}

function Rings({ w, h }: Box) {
  const reach = Math.hypot(w, h) + 34;
  const radii: number[] = [];
  for (let r = 28; r < reach; r += 34) radii.push(r);
  return (
    <g fill="none" stroke={LINE} strokeWidth={15} opacity={0.13}>
      {radii.map((r) => (
        <circle key={r} cx={36} cy={h - 30} r={r} />
      ))}
    </g>
  );
}

function Blobs({ id, w, h, moving }: Box & { moving: boolean }) {
  const sx = w / 390;
  const spec = [
    [318 * sx, 84, 150, `color-mix(in srgb, var(--color-field-top) 45%, ${KEY})`, 0.75, -40, 50, 13],
    [54, 250, 170, LIGHT, 0.45, 60, -30, 17],
    [240 * sx, 420, 160, DARK, 0.6, -50, -40, 15],
    [w + 2, 300, 100, KEY, 0.4, -30, 40, 11],
  ] as const;
  return (
    <>
      <defs>
        <filter id={`${id}-bl`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="46" />
        </filter>
      </defs>
      <g filter={`url(#${id}-bl)`}>
        {spec.map(([x, y, r, color, opacity, dx, dy, t], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={r}
            opacity={opacity}
            className={moving ? 'fx-lava' : undefined}
            style={{ fill: color, ...(moving ? vars({ '--dx': `${dx}px`, '--dy': `${dy}px`, '--t': `${t}s`, '--d': `-${i * 3}s` }) : {}) }}
          />
        ))}
      </g>
      <Grain id={id} w={w} h={h} strength={0.45} />
    </>
  );
}

function Aurora({ id, w, h }: Box) {
  const sx = w / 390;
  const beams = [
    [90 * sx, -60, 70, 560, -24, KEY, 9, 0],
    [190 * sx, -80, 54, 600, -18, LIGHT, 12, 2],
    [300 * sx, -70, 40, 520, -30, `color-mix(in srgb, ${KEY} 60%, white)`, 8, 4],
  ] as const;
  return (
    <>
      <defs>
        <filter id={`${id}-ablur`} x="-80%" y="-20%" width="260%" height="140%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
        {beams.map(([, , , , , color], i) => (
          <linearGradient key={i} id={`${id}-ab${i}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" style={{ stopColor: color, stopOpacity: 0 }} />
            <stop offset="0.35" style={{ stopColor: color, stopOpacity: 0.9 }} />
            <stop offset="1" style={{ stopColor: color, stopOpacity: 0 }} />
          </linearGradient>
        ))}
      </defs>
      <g opacity={0.75}>
        {beams.map(([x, y, bw, bh, rot, , t, d], i) => (
          <g key={i} className="fx-aurora" style={vars({ '--t': `${t}s`, '--d': `-${d}s` })}>
            <rect
              x={x}
              y={y}
              width={bw}
              height={bh}
              rx={bw / 2}
              fill={`url(#${id}-ab${i})`}
              transform={`rotate(${rot} ${x + bw / 2} ${y})`}
              filter={`url(#${id}-ablur)`}
            />
          </g>
        ))}
      </g>
      <Grain id={id} w={w} h={h} strength={0.4} />
    </>
  );
}

function Shine({ id, w, h }: Box) {
  const sweep = vars({ '--t': '7s', '--to': `${w + 250}px` });
  return (
    <>
      <Grain id={id} w={w} h={h} strength={0.6} />
      <defs>
        <linearGradient id={`${id}-sh`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="white" stopOpacity="0" />
          <stop offset="0.5" stopColor="white" stopOpacity="0.34" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g className="fx-sweep" style={sweep}>
        <rect x="0" y="-100" width="150" height={h + 200} fill={`url(#${id}-sh)`} transform="skewX(-22)" />
      </g>
      <g className="fx-sweep" style={{ ...sweep, ...vars({ '--d': '-0.35s' }) }}>
        <rect x="0" y="-100" width="40" height={h + 200} fill={`url(#${id}-sh)`} transform="skewX(-22)" opacity={0.7} />
      </g>
    </>
  );
}

function Stars({ id, w, h }: Box) {
  const next = random(11);
  const count = Math.round(86 * Math.max(1, (w * h) / (390 * 520)));
  return (
    <>
      <g style={{ fill: 'var(--color-on-field)' }}>
        {Array.from({ length: count }, (_, i) => {
          const x = next() * w;
          const y = next() * h;
          const r = [0.7, 0.9, 1.1, 1.4, 1.8][Math.floor(next() * 5)]!;
          const opacity = 0.25 + next() * 0.45;
          const twinkle = i % 3 === 0;
          const t = 2.4 + next() * 3.1;
          const d = next() * 5;
          return (
            <circle
              key={i}
              cx={x.toFixed(1)}
              cy={y.toFixed(1)}
              r={r}
              opacity={opacity.toFixed(2)}
              className={twinkle ? 'fx-twinkle' : undefined}
              style={twinkle ? vars({ '--t': `${t.toFixed(1)}s`, '--d': `-${d.toFixed(1)}s` }) : undefined}
            />
          );
        })}
      </g>
      <Grain id={id} w={w} h={h} strength={0.35} />
    </>
  );
}

function art(background: BackgroundId, box: Box): ReactNode {
  switch (background) {
    case 'plain':
      return null;
    case 'grain':
      return <Grain {...box} />;
    case 'linen':
      return <Linen {...box} />;
    case 'contour':
      return <Contour {...box} />;
    case 'reeded':
      return <Reeded {...box} />;
    case 'halftone':
      return <Halftone {...box} />;
    case 'burst':
      return <Burst {...box} />;
    case 'rings':
      return <Rings {...box} />;
    case 'mesh':
      return <Blobs {...box} moving={false} />;
    case 'waves':
      return <Waves {...box} />;
    case 'ripples':
      return <Ripples {...box} />;
    case 'leaves':
      return <Leaves {...box} />;
    case 'lava':
      return <Blobs {...box} moving />;
    case 'aurora':
      return <Aurora {...box} />;
    case 'shine':
      return <Shine {...box} />;
    case 'stars':
      return <Stars {...box} />;
  }
}

/** One background over a field of `w` by `h`, clipped by the caller. */
export function FieldTexture({ background, id, w, h, boost = 0 }: { background: BackgroundId; id: string; w: number; h: number; boost?: number }) {
  return <g opacity={Math.min(1, (STRENGTH[background] ?? 0.5) + boost)}>{art(background, { id, w, h })}</g>;
}
