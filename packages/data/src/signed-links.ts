import type { MoniSupabase } from './supabase';

/** How long a signed link works. */
const SIGNED_SECONDS = 60 * 60;
/** A link this close to expiring is signed again, so a screen never gets one that dies while it is open. */
const RENEW_MS = 5 * 60 * 1000;

type Signed = { url: Promise<string | null>; expiresAt: number };

/**
 * Signs links to files in a private bucket and keeps each until shortly before it expires. A file storage
 * refuses (missing, someone else's, or the bucket itself missing) has no link: `keepMisses` keeps that answer
 * as long as a link would last, otherwise the next ask tries again.
 */
export function signedLinks(
  supabase: Pick<MoniSupabase, 'storage'>,
  bucket: string,
  { keepMisses, now }: { keepMisses: boolean; now: () => number },
): (path: string) => Promise<string | null> {
  const signed = new Map<string, Signed>();

  async function sign(path: string): Promise<string | null> {
    try {
      const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, SIGNED_SECONDS);
      return error ? null : data.signedUrl;
    } catch {
      return null;
    }
  }

  return (path) => {
    const cached = signed.get(path);
    if (cached && now() < cached.expiresAt - RENEW_MS) return cached.url;
    const entry: Signed = { url: sign(path), expiresAt: now() + SIGNED_SECONDS * 1000 };
    signed.set(path, entry);
    if (!keepMisses) {
      void entry.url.then((url) => {
        if (url === null && signed.get(path) === entry) signed.delete(path);
      });
    }
    return entry.url;
  };
}
