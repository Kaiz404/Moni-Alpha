import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({}) }));

const { shownAppIcon } = await import('@/lib/app-icon');

const LINKED = { userId: 'u1', notificationPackage: 'com.bank' };
const SIGNED = 'https://abc.supabase.co/storage/v1/object/sign/app-icons/u1/com.bank.png?token=x';

describe('shownAppIcon', () => {
  it('draws the glyph for a wallet that links no app, or one not saved yet', () => {
    expect(shownAppIcon({ userId: 'u1', notificationPackage: null }, undefined)).toBeNull();
    expect(shownAppIcon(null, undefined)).toBeNull();
  });

  it('draws the glyph while the icon is asked for, and when there is none or no bucket yet', () => {
    expect(shownAppIcon(LINKED, undefined)).toBeNull();
    expect(shownAppIcon(LINKED, { key: 'u1/com.bank', url: null })).toBeNull();
  });

  it('draws the icon signed for this wallet app only', () => {
    expect(shownAppIcon(LINKED, { key: 'u1/com.bank', url: SIGNED })).toBe(SIGNED);
    expect(shownAppIcon({ userId: 'u1', notificationPackage: 'com.other' }, { key: 'u1/com.bank', url: SIGNED })).toBeNull();
  });
});
