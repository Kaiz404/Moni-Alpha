'use client';

import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import './home-field.css';

const CORNER = 34;
/** The field's last element sits this far above the flat edge (SX7-20: 22 under the wallet strip). */
const UNDER = 22;

/**
 * The Mint field (tokens.md § Home field and hero): a one-hue gradient from the top to the edge + 40 with
 * two still grain layers, feTurbulence in the field's own light and dark tones at about 17% each.
 * `edge` draws the flat bottom whose corners curve 34 down into the sides; without it the field is the
 * whole box, for a panel that rounds its own corners.
 */
function FieldPaint({ width, height, edge, tint }: { width: number; height: number; edge?: number; tint?: string }) {
  const id = useId().replace(/:/g, '');
  const bottom = edge ?? height;
  const shape =
    edge === undefined
      ? `M0,0 H${width} V${height} H0 Z`
      : `M0,0 L0,${edge + CORNER} Q0,${edge} ${CORNER},${edge} L${width - CORNER},${edge} Q${width},${edge} ${width},${edge + CORNER} L${width},0 Z`;
  const grain = (name: string, frequency: number, seed: number, channel: 'R' | 'G', tone: string) => (
    <filter id={`${id}-${name}`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency={frequency} numOctaves={2} seed={seed} stitchTiles="stitch" result="noise" />
      <feColorMatrix in="noise" type="matrix" values={`0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${channel === 'R' ? '3.2 0' : '0 3.2'} 0 0 -1.45`} result="mask" />
      <feFlood style={{ floodColor: tone } as CSSProperties} result="tone" />
      <feComposite in="tone" in2="mask" operator="in" />
    </filter>
  );
  if (tint) {
    return (
      <svg className="field-paint" width={width} height={height} aria-hidden="true">
        <path d={shape} style={{ fill: tint }} />
      </svg>
    );
  }
  return (
    <svg className="field-paint" width={width} height={height} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-fill`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={bottom + 40}>
          <stop offset="0" className="field-top" />
          <stop offset="1" className="field-bottom" />
        </linearGradient>
        <clipPath id={`${id}-clip`}>
          <path d={shape} />
        </clipPath>
        {grain('light', 0.9, 3, 'R', 'var(--color-field-grain-light)')}
        {grain('dark', 0.75, 9, 'G', 'var(--color-field-grain-dark)')}
      </defs>
      <path d={shape} fill={`url(#${id}-fill)`} />
      <g clipPath={`url(#${id}-clip)`} opacity={0.5}>
        <rect width={width} height={height} filter={`url(#${id}-light)`} opacity={0.34} />
        <rect width={width} height={height} filter={`url(#${id}-dark)`} opacity={0.34} />
      </g>
    </svg>
  );
}

/**
 * The phone layout's field: from the top of the page, full bleed, behind the header and every element
 * marked `data-on-field`, ending 22 under the lowest of them (#171, SX7-20). A `tint` paints the band in
 * one solid colour instead of the Mint field, as a wallet's page does in the wallet's colour (#177).
 */
export function PhoneField({ tint }: { tint?: string } = {}) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ width: number; edge: number } | null>(null);
  useLayoutEffect(() => {
    const element = ref.current!;
    const page = element.parentElement!;
    const measure = () => {
      if (!element.offsetParent) return setBox(null);
      const top = page.getBoundingClientRect().top;
      const lowest = Math.max(...[...page.querySelectorAll<HTMLElement>('[data-on-field]')].map((each) => each.getBoundingClientRect().bottom - top), 0);
      const width = Math.round(element.getBoundingClientRect().width);
      const edge = Math.round(lowest + UNDER);
      setBox((current) => (current?.width === width && current.edge === edge ? current : { width, edge }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(page);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);
  return (
    <div ref={ref} className="phone-field" data-only="phone" data-tint={tint ? '' : undefined} aria-hidden="true" style={{ height: box ? box.edge + CORNER : 0 }}>
      {box && <FieldPaint width={box.width} height={box.edge + CORNER} edge={box.edge} tint={tint} />}
    </div>
  );
}

/** The field as a panel in landscape: it fills its box, and the panel rounds the corners. */
export function PanelField() {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  useLayoutEffect(() => {
    const element = ref.current!;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry!.contentRect.width);
      const height = Math.round(entry!.contentRect.height);
      setBox((current) => (current?.width === width && current.height === height ? current : width && height ? { width, height } : null));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="panel-field" aria-hidden="true">
      {box && <FieldPaint width={box.width} height={box.height} />}
    </div>
  );
}
