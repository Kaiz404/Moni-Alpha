import type { WalletFinish } from '@repo/design';
import { useId } from 'react';
import './wallet-finish.css';

/** Today's card: two blobs, White 42% and Black 12%. On a hero they sit at the right end. */
function Blobs({ at }: { at: 'card' | 'hero' }) {
  return (
    <svg className="finish-blobs" data-at={at} viewBox="0 0 148 96" preserveAspectRatio={at === 'hero' ? 'xMaxYMid slice' : 'none'}>
      <path d="M92,-18 C122,-26 162,-6 158,30 C155,58 128,62 112,50 C96,38 70,40 66,18 C63,2 74,-12 92,-18 Z" className="finish-blob-light" />
      <path d="M108,70 C126,58 160,64 162,88 C164,112 132,118 112,110 C94,103 92,80 108,70 Z" className="finish-blob-deep" />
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

/**
 * A wallet's finish over its colour (canvas CU-Wallets): the card's own background is the colour, set as
 * `--finish-colour` too, and this layer sits under its text. Shine and Holo move only without Reduce motion.
 */
export function FinishLayer({ finish, blobs = 'card' }: { finish: WalletFinish; blobs?: 'card' | 'hero' }) {
  return (
    <span className="finish" data-finish={finish} aria-hidden="true">
      <FinishArt finish={finish} blobs={blobs} />
    </span>
  );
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
          <span className="finish-sweep" />
        </>
      );
    case 'holo':
      return (
        <>
          <span className="finish-fill finish-holo" />
          <span className="finish-fill finish-holo-light" />
        </>
      );
    default:
      return <span className="finish-fill finish-pattern" />;
  }
}
