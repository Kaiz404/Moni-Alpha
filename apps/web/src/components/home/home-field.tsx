'use client';

import { fieldArt, type BackgroundId, type WalletFinish } from '@repo/design';
import { useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { FinishLayer } from '@/components/wallets/wallet-finish';
import { useAppearance } from '@/lib/use-appearance';
import { usePauseWhenHidden } from '@/components/use-pause-when-hidden';
import { FieldNoise, FieldSvg, LiveLayer, splitLayers } from './field-textures';
import './home-field.css';

const CORNER = 34;
/** The field's last element sits this far above the flat edge (SX7-20: 22 under the wallet strip). */
const UNDER = 22;

function edgePath(width: number, height: number, edge?: number): string {
  return edge === undefined
    ? `M0,0 H${width} V${height} H0 Z`
    : `M0,0 L0,${edge + CORNER} Q0,${edge} ${CORNER},${edge} L${width - CORNER},${edge} Q${width},${edge} ${width},${edge + CORNER} L${width},0 Z`;
}

/**
 * The field (tokens.md § Home field and hero) in the chosen theme: a one-hue gradient from the top to the
 * edge + 40 with the chosen background over it, Grain by default. `edge` draws the flat bottom whose corners
 * curve 34 down into the sides; without it the field is the whole box, for a panel that rounds its own corners.
 * A still background is one SVG. A moving one keeps its gradient and still marks in one SVG and its grain in
 * another on top, with each moving mark between them as its own element, so nothing else repaints as it moves.
 */
function FieldPaint({ width, height, edge }: { width: number; height: number; edge?: number }) {
  const id = useId().replace(/:/g, '');
  const { background } = useAppearance();
  usePauseWhenHidden();
  const art = useMemo(() => fieldArt(background, width, height), [background, width, height]);
  const { still, moving } = useMemo(() => splitLayers(art), [art]);
  const shape = edgePath(width, height, edge);
  const gradient = (
    <defs>
      <linearGradient id={`${id}-fill`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={(edge ?? height) + 40}>
        <stop offset="0" className="field-top" />
        <stop offset="1" className="field-bottom" />
      </linearGradient>
      <clipPath id={`${id}-clip`}>
        <path d={shape} />
      </clipPath>
    </defs>
  );
  const marks = (
    <g clipPath={`url(#${id}-clip)`}>
      <g opacity={art.markOpacity}>
        <FieldSvg id={id} layers={still} w={width} h={height} />
        {moving.length ? null : <FieldNoise id={id} layers={art.noise} w={width} h={height} />}
      </g>
    </g>
  );
  if (!moving.length) {
    return (
      <svg className="field-paint" width={width} height={height} aria-hidden="true" data-background={background}>
        {gradient}
        <path d={shape} fill={`url(#${id}-fill)`} />
        {marks}
      </svg>
    );
  }
  return (
    <div className="field-paint field-live" style={{ width, height, clipPath: `path('${shape}')` }} aria-hidden="true" data-background={background}>
      <svg className="field-layer" width={width} height={height}>
        {gradient}
        <path d={shape} fill={`url(#${id}-fill)`} />
        {marks}
      </svg>
      <div className="field-layer">
        {moving.map((layer, i) => (
          <LiveLayer key={i} id={`${id}-m${i}`} layer={layer} w={width} h={height} strength={art.markOpacity} />
        ))}
      </div>
      <svg className="field-layer" width={width} height={height}>
        <g opacity={art.markOpacity}>
          <FieldNoise id={`${id}-top`} layers={art.noise} w={width} h={height} />
        </g>
      </svg>
    </div>
  );
}

const TILE_FIELD = { width: 390, height: 520 };

/** A background as a small square in the field's current colours, for Appearance. It holds still. */
export function FieldTile({ background, size }: { background: BackgroundId; size: number }) {
  const id = useId().replace(/:/g, '');
  const art = useMemo(() => fieldArt(background, TILE_FIELD.width, TILE_FIELD.height), [background]);
  return (
    <svg className="field-paint field-tile" width={size} height={size} viewBox="150 50 140 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="field-top" />
          <stop offset="1" className="field-bottom" />
        </linearGradient>
      </defs>
      <rect width={TILE_FIELD.width} height={TILE_FIELD.height} fill={`url(#${id}-fill)`} />
      <g opacity={Math.min(1, art.markOpacity + 0.3)}>
        <FieldSvg id={id} layers={art.layers} w={TILE_FIELD.width} h={TILE_FIELD.height} />
        <FieldNoise id={id} layers={art.noise} w={TILE_FIELD.width} h={TILE_FIELD.height} />
      </g>
    </svg>
  );
}

/** A wallet's band: its colour with its finish, in the field's shape. */
function TintPaint({ width, height, edge, tint, finish }: { width: number; height: number; edge: number; tint: string; finish: WalletFinish }) {
  return (
    <div className="tint-paint" style={{ width, height, clipPath: `path('${edgePath(width, height, edge)}')`, background: tint, '--finish-colour': tint } as CSSProperties}>
      <FinishLayer finish={finish} blobs="hero" />
    </div>
  );
}

/**
 * The phone layout's field: from the top of the page, full bleed, behind the header and every element
 * marked `data-on-field`, ending 22 under the lowest of them (#171, SX7-20). A `tint` paints the band in
 * the wallet's colour and finish instead of the field, as a wallet's page does (#177).
 */
export function PhoneField({ tint, ink, finish = 'soft' }: { tint?: string; ink?: 'on-category' | 'foreground'; finish?: WalletFinish } = {}) {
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
    // A page held at its least height doesn't resize when the wallet strip arrives; Home's own box does.
    const home = page.querySelector<HTMLElement>('.home');
    if (home) observer.observe(home);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);
  return (
    <div ref={ref} className="phone-field" data-only="phone" data-tint={tint ? '' : undefined} data-ink={ink} aria-hidden="true" style={{ height: box ? box.edge + CORNER : 0 }}>
      {box &&
        (tint ? (
          <TintPaint width={box.width} height={box.edge + CORNER} edge={box.edge} tint={tint} finish={finish} />
        ) : (
          <FieldPaint width={box.width} height={box.edge + CORNER} edge={box.edge} />
        ))}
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
