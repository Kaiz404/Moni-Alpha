'use client';

import { useRef, useState } from 'react';
import { QrCode } from '@/components/auth/qr-code';
import { Floating } from '@/components/controls/floating';
import { Glyph } from '@/components/ledger/glyph';
import { SITE_FACTS, factText } from '@/lib/site-facts';

/** The Play listing, null until it is confirmed. */
export const PLAY_LINK = SITE_FACTS.googlePlayUrl.confirmed ? factText('googlePlayUrl') : null;

/**
 * Where bank alerts come from, on a computer: the Play listing as a QR to point the phone at, and the
 * Play link. Nothing until `link` is confirmed, so the guide never offers a placeholder. The phone
 * layout leaves it to Home's Get the app banner after the guide.
 */
export function GetTheApp({ link }: { link: string | null }) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  if (!link) return null;
  return (
    <>
      <button
        ref={anchor}
        type="button"
        className="guide-button guide-later press"
        data-only="sidebar rail rail-one-column"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((was) => !was)}
      >
        Get the app
      </button>
      {open && (
        <Floating anchor={anchor} role="dialog" label="Get the app" side="top" align="end" className="get-the-app" onClose={() => setOpen(false)}>
          <GetTheAppCard link={link} />
        </Floating>
      )}
    </>
  );
}

/** The popover's inside: the Play listing as a QR, and the Play badge. */
export function GetTheAppCard({ link }: { link: string }) {
  return (
    <>
      <QrCode value={link} size={168} label="MoniCat on Google Play" />
      <b>Point your phone&apos;s camera here</b>
      <a className="get-the-app-store press" href={link} target="_blank" rel="noreferrer" data-focus-first>
        <Glyph name="google-play" size={22} />
        <span>
          <small>Get it on</small>
          Google Play
        </span>
      </a>
    </>
  );
}
