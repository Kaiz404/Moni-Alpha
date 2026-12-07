import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';

import { appIconPath, appIconUploads, appIcons } from '../app-icons';

const BASE = 'https://dev.supabase.co/storage/v1/object';
const ICON = 'data:image/png;base64,iVBORw0KGgo=';
const NEW_ICON = 'data:image/png;base64,iVBORw0KGgoA';

type Storage = { bucket: boolean; files: Set<string>; refuseUploads?: boolean };

/** Storage behind a real client: each request is recorded, and a missing bucket answers as Supabase does before the migration. */
function fakeStorage(state: Storage) {
  const requests: string[] = [];
  const bodies: number[] = [];
  const missingBucket = () =>
    new Response(JSON.stringify({ statusCode: '404', error: 'Bucket not found', message: 'Bucket not found' }), { status: 400 });
  const fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    requests.push(`${init?.method} ${url.replace(BASE, '')}`);
    if (!state.bucket) return missingBucket();
    const signPath = url.startsWith(`${BASE}/sign/app-icons/`) ? url.replace(`${BASE}/sign/app-icons/`, '') : null;
    if (signPath !== null) {
      if (!state.files.has(signPath)) {
        return new Response(JSON.stringify({ statusCode: '404', error: 'not_found', message: 'Object not found' }), { status: 400 });
      }
      return new Response(JSON.stringify({ signedURL: `/object/sign/app-icons/${signPath}?token=t` }), { status: 200 });
    }
    if (state.refuseUploads) return new Response(JSON.stringify({ statusCode: '500', error: 'x', message: 'down' }), { status: 500 });
    const body = init?.body;
    bodies.push(body instanceof Blob ? body.size : body instanceof Uint8Array ? body.byteLength : -1);
    state.files.add(url.replace(`${BASE}/app-icons/`, ''));
    return new Response(JSON.stringify({ Key: 'k' }), { status: 200 });
  };
  const supabase = createClient('https://dev.supabase.co', 'sb_publishable_test', {
    auth: { persistSession: false },
    global: { fetch },
  });
  return { supabase, requests, bodies };
}

function memory() {
  const kept = new Map<string, string>();
  return { get: (path: string) => kept.get(path), set: (path: string, value: string) => void kept.set(path, value) };
}

describe('appIconPath', () => {
  it('keeps an Android package inside the user folder and refuses anything else', () => {
    expect(appIconPath('u-1', 'com.maybank2u.life')).toBe('u-1/com.maybank2u.life.png');
    expect(appIconPath('u-1', '../u-2/com.bank')).toBeNull();
    expect(appIconPath('u-1', '')).toBeNull();
  });
});

describe('appIconUploads', () => {
  it('uploads an icon once, then asks storage nothing for the same icon', async () => {
    const { supabase, requests, bodies } = fakeStorage({ bucket: true, files: new Set() });
    const upload = appIconUploads(supabase, memory(), () => 0);

    expect(await upload('u-1', 'com.bank', ICON)).toBe(true);
    expect(await upload('u-1', 'com.bank', ICON)).toBe(true);
    expect(requests).toEqual(['POST /app-icons/u-1/com.bank.png']);
    expect(bodies).toEqual([8]);
  });

  it('replaces an icon the app changed', async () => {
    const { supabase, requests } = fakeStorage({ bucket: true, files: new Set() });
    const upload = appIconUploads(supabase, memory(), () => 0);

    await upload('u-1', 'com.bank', ICON);
    expect(await upload('u-1', 'com.bank', NEW_ICON)).toBe(true);
    expect(requests).toEqual(['POST /app-icons/u-1/com.bank.png', 'POST /app-icons/u-1/com.bank.png']);
  });

  it('shares one request between badges asking at once', async () => {
    const { supabase, requests } = fakeStorage({ bucket: true, files: new Set() });
    const upload = appIconUploads(supabase, memory(), () => 0);

    expect(await Promise.all([upload('u-1', 'com.bank', ICON), upload('u-1', 'com.bank', ICON)])).toEqual([true, true]);
    expect(requests).toHaveLength(1);
  });

  it('before the bucket exists fails quietly, waits 15 minutes, then uploads', async () => {
    const state: Storage = { bucket: false, files: new Set() };
    const { supabase, requests } = fakeStorage(state);
    let clock = 0;
    const upload = appIconUploads(supabase, memory(), () => clock);

    expect(await upload('u-1', 'com.bank', ICON)).toBe(false);
    clock = 14 * 60 * 1000;
    expect(await upload('u-1', 'com.bank', ICON)).toBe(false);
    expect(requests).toHaveLength(1);

    state.bucket = true;
    clock = 15 * 60 * 1000;
    expect(await upload('u-1', 'com.bank', ICON)).toBe(true);
    expect(requests).toHaveLength(2);
  });

  it('remembers across launches what it uploaded', async () => {
    const kept = memory();
    const first = fakeStorage({ bucket: true, files: new Set() });
    await appIconUploads(first.supabase, kept, () => 0)('u-1', 'com.bank', ICON);
    const relaunch = fakeStorage({ bucket: true, files: new Set() });

    expect(await appIconUploads(relaunch.supabase, kept, () => 0)('u-1', 'com.bank', ICON)).toBe(true);
    expect(relaunch.requests).toEqual([]);
  });

  it('uploads nothing that is not a PNG data URI', async () => {
    const { supabase, requests } = fakeStorage({ bucket: true, files: new Set() });
    const upload = appIconUploads(supabase, memory(), () => 0);

    expect(await upload('u-1', 'com.bank', 'file:///icon.png')).toBe(false);
    expect(await upload('u-1', 'com/../bank', ICON)).toBe(false);
    expect(requests).toEqual([]);
  });
});

describe('appIcons', () => {
  it('signs the uploaded icon of a wallet linked to an app', async () => {
    const { supabase, requests } = fakeStorage({ bucket: true, files: new Set(['u-1/com.bank.png']) });
    const icon = appIcons(supabase, () => 0);

    expect(await icon({ userId: 'u-1', notificationPackage: 'com.bank' })).toBe(`${BASE}/sign/app-icons/u-1/com.bank.png?token=t`);
    expect(await icon({ userId: 'u-1', notificationPackage: null })).toBeNull();
    expect(requests).toEqual(['POST /sign/app-icons/u-1/com.bank.png']);
  });

  it('has no icon before the bucket exists or before the phone uploaded one, and asks once a session', async () => {
    const { supabase, requests } = fakeStorage({ bucket: false, files: new Set() });
    const icon = appIcons(supabase, () => 0);

    expect(await icon({ userId: 'u-1', notificationPackage: 'com.bank' })).toBeNull();
    expect(await icon({ userId: 'u-1', notificationPackage: 'com.bank' })).toBeNull();
    expect(requests).toHaveLength(1);
  });
});
