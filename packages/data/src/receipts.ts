import { receiptPath } from '@repo/core';

import { signedLinks } from './signed-links';
import type { MoniSupabase } from './supabase';

/** A signed link to a stored receipt photo, or null when there is none to show: not uploaded yet, or the signing failed. */
export type ReceiptPhotos = (stored: string | null | undefined) => Promise<string | null>;

/**
 * Reads receipt photos from the private `receipts` bucket, where storage policies let a user read only
 * their own `{uid}/` folder. Takes what a capture or transaction stores (see `receiptPath`) and keeps
 * each signed link until shortly before it expires; one reader per client.
 */
export function receiptPhotos(supabase: Pick<MoniSupabase, 'storage'>, now: () => number = Date.now): ReceiptPhotos {
  const link = signedLinks(supabase, 'receipts', { keepMisses: false, now });
  return (stored) => {
    const path = receiptPath(stored);
    return path ? link(path) : Promise.resolve(null);
  };
}
