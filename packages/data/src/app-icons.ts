import { signedLinks } from './signed-links';
import type { MoniSupabase } from './supabase';

/**
 * The launcher icons of the banking apps a user's wallets link, uploaded by the phone so the web can
 * draw them: `{userId}/{android package}.png` in the private `app-icons` bucket, each user's own folder only.
 */
const APP_ICONS_BUCKET = 'app-icons';
const PNG_DATA_URI = 'data:image/png;base64,';
/** A failed upload (offline, or the bucket not made yet) waits this long before the next try. */
const RETRY_MS = 15 * 60 * 1000;

/** Null for a package name that isn't Android's, which would leave the user's folder. */
export function appIconPath(userId: string, packageName: string): string | null {
  return /^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)*$/.test(packageName) ? `${userId}/${packageName}.png` : null;
}

/** A signed link to the icon the phone uploaded for a wallet's app, or null: none linked, none uploaded, or no bucket yet. */
export type AppIcons = (wallet: { userId: string; notificationPackage: string | null }) => Promise<string | null>;

/** One reader per client. A miss is kept as long as a link would be, so a page of badges asks once each. */
export function appIcons(supabase: Pick<MoniSupabase, 'storage'>, now: () => number = Date.now): AppIcons {
  const link = signedLinks(supabase, APP_ICONS_BUCKET, { keepMisses: true, now });
  return ({ userId, notificationPackage }) => {
    const path = notificationPackage ? appIconPath(userId, notificationPackage) : null;
    return path ? link(path) : Promise.resolve(null);
  };
}

/** What the phone remembers it uploaded: a fingerprint of each icon by its path. */
export type UploadedIcons = {
  get(path: string): string | undefined;
  set(path: string, fingerprint: string): void;
};

/** Uploads a wallet's app icon from its PNG data URI; true once the bucket holds this very icon. Never throws. */
export type AppIconUpload = (userId: string, packageName: string, dataUri: string) => Promise<boolean>;

/**
 * Uploads each icon once: the same icon again asks storage nothing, a changed one replaces it, a failure
 * waits `RETRY_MS` before the next try, and screens asking at once share one request.
 */
export function appIconUploads(
  supabase: Pick<MoniSupabase, 'storage'>,
  uploaded: UploadedIcons,
  now: () => number = Date.now,
): AppIconUpload {
  const pending = new Map<string, Promise<boolean>>();
  const failedAt = new Map<string, number>();

  async function upload(path: string, fingerprint: string, base64: string): Promise<boolean> {
    try {
      const { error } = await supabase.storage
        .from(APP_ICONS_BUCKET)
        .upload(path, decodeBase64(base64), { contentType: 'image/png', upsert: true });
      if (error) throw error;
      uploaded.set(path, fingerprint);
      failedAt.delete(path);
      return true;
    } catch {
      failedAt.set(path, now());
      return false;
    }
  }

  return async (userId, packageName, dataUri) => {
    const path = appIconPath(userId, packageName);
    if (!path || !dataUri.startsWith(PNG_DATA_URI)) return false;
    const fingerprint = fingerprintOf(dataUri);
    if (uploaded.get(path) === fingerprint) return true;
    const inFlight = pending.get(path);
    if (inFlight) return inFlight;
    const failed = failedAt.get(path);
    if (failed !== undefined && now() - failed < RETRY_MS) return false;
    const attempt = upload(path, fingerprint, dataUri.slice(PNG_DATA_URI.length)).finally(() => pending.delete(path));
    pending.set(path, attempt);
    return attempt;
  };
}

function decodeBase64(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** FNV-1a over the data URI with its length: enough to tell one icon from the next, not a security hash. */
function fingerprintOf(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${text.length}:${(hash >>> 0).toString(16)}`;
}
