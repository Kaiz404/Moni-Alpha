'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { Glyph } from '@/components/ledger/glyph';
import { FullPage } from '@/components/states/full-page';
import { captureSentryError } from '@/lib/sentry';

/** W2-States 500: neutral, because nothing is lost. Try again re-renders the part that failed. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => captureSentryError(error), [error]);
  return (
    <FullPage
      mood="neutral"
      title="Something went wrong on our side"
      line="Nothing you added is lost. Try again in a minute; if it keeps happening, MoniCat status says what's going on."
    >
      <button type="button" className="btn btn-ink press" onClick={reset}>
        <Glyph name="refresh" size={20} />
        Try again
      </button>
      <Link href="/home" className="btn btn-sand press">
        <Glyph name="home-outline" size={20} />
        Back to Home
      </Link>
    </FullPage>
  );
}
