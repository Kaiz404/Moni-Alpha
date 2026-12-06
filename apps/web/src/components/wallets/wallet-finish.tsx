import { cardSweep, dotGrid, dots, holo, motionCss, PATTERN_MAX_WIDTH, stripeBand, stripes, WALLET_CARD, walletBlobs, walletFinishes, type WalletFinish } from '@repo/design';
import { useId, type CSSProperties } from 'react';
import { usePauseWhenHidden } from '@/components/use-pause-when-hidden';
import './wallet-finish.css';

const vars = (values: Record<string, string | number>) => values as CSSProperties;
/** `size` on the card, scaled with the finish's width, between `min` and its size on the widest finish. */
const scaled = (size: number, min: number, widest: number) => `clamp(${min}px, ${(size / WALLET_CARD.width) * 100}cqw, ${widest}px)`;

/** Today's card: two blobs, White 42% and Black 12%. On a hero they sit at the right end. */
function Blobs({ at }: { at: 'card' | 'hero' }) {
  return (
    <svg className="finish-blobs" data-at={at} viewBox={`0 0 ${WALLET_CARD.width} ${WALLET_CARD.height}`} preserveAspectRatio={at === 'hero' ? 'xMaxYMid slice' : 'none'}>
      {[walletBlobs.light, walletBlobs.dark].map((blob) => (
        <path key={blob.d} d={blob.d} fill={blob.color} fillOpacity={blob.opacity} />
      ))}
    </svg>
  );
}

function GrainLayer() {
  const id = `${useId().replace(/:/g, '')}-grain`;
  return (
    <>
      <svg className="finish-fill">
        <filter id={id}>
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 0.09  0 0 0 0 0.09  0 0 0 0 0.1  0 0 0 0.55 0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${id})`} opacity={0.55} />
      </svg>
      <span className="finish-fill finish-grain-light" />
    </>
  );
}

const PATTERN = vars({
  '--stripe': scaled(stripes.band, stripes.min, stripeBand(PATTERN_MAX_WIDTH)),
  '--stripe-gap': `${stripes.gap}px`,
  '--dot': scaled(dots.grid, dots.min, dotGrid(PATTERN_MAX_WIDTH)),
});

const SWEEP = vars({
  ...motionCss(cardSweep.motion),
  '--from': `${cardSweep.from * 100}%`,
  '--to': `${cardSweep.to * 100}%`,
  '--skew': `${cardSweep.skew}deg`,
  width: `max(${cardSweep.min}px, ${cardSweep.share * 100}%)`,
  background: `linear-gradient(90deg, transparent, rgb(255 255 255 / ${cardSweep.peak}), transparent)`,
});

const HOLO = vars({
  ...motionCss(holo.motion),
  '--shift': `${(-(holo.size - 1) / holo.size) * 100}%`,
  width: `${holo.size * 100}%`,
  height: `${holo.size * 100}%`,
  top: `${(-(holo.size - 1) / 2) * 100}%`,
  opacity: holo.opacity,
  background: `linear-gradient(${holo.angle}deg, ${holo.stops.join(', ')})`,
});

/**
 * A wallet's finish over its colour (canvas CU-Wallets), drawn from `@repo/design`'s finish spec: the card's
 * own background is the colour, set as `--finish-colour` too, and this layer sits under its text. Shine and
 * Holo move only without Reduce motion, and pause while the tab is hidden.
 */
export function FinishLayer({ finish, blobs = 'card' }: { finish: WalletFinish; blobs?: 'card' | 'hero' }) {
  return (
    <span className="finish" data-finish={finish} aria-hidden="true">
      {walletFinishes[finish].moving ? <Moving /> : null}
      <FinishArt finish={finish} blobs={blobs} />
    </span>
  );
}

function Moving() {
  usePauseWhenHidden();
  return null;
}

function FinishArt({ finish, blobs }: { finish: WalletFinish; blobs: 'card' | 'hero' }) {
  switch (finish) {
    case 'soft':
      return <Blobs at={blobs} />;
    case 'plain':
      return null;
    case 'grain':
      return <GrainLayer />;
    case 'shine':
      return (
        <>
          <Blobs at={blobs} />
          <span className="finish-sweep" style={SWEEP} />
        </>
      );
    case 'holo':
      return (
        <>
          <span className="finish-holo" style={HOLO} />
          <span className="finish-fill finish-holo-light" />
        </>
      );
    default:
      return <span className="finish-fill finish-pattern" style={PATTERN} />;
  }
}
