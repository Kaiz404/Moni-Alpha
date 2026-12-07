import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const SIGNED = 'https://abc.supabase.co/storage/v1/object/sign/app-icons/u1/com.bank.png?token=x';

vi.mock('@/lib/app-icon', () => ({
  useWalletAppIcon: (wallet: { notificationPackage: string | null } | null) => (wallet?.notificationPackage === 'com.bank' ? SIGNED : null),
}));

const { WalletBadge } = await import('../wallet-badge');

const glyph = <span className="wallet-hero-badge">glyph</span>;

describe('WalletBadge', () => {
  it('draws the linked app icon in place of the glyph tile', () => {
    const html = renderToStaticMarkup(<WalletBadge wallet={{ userId: 'u1', notificationPackage: 'com.bank' }} size={48} radius={14}>{glyph}</WalletBadge>);
    expect(html).toContain(`<img src="${SIGNED}" alt="" width="48" height="48" style="flex:none;display:block;object-fit:cover;border-radius:14px"/>`);
    expect(html).not.toContain('glyph');
  });

  it('falls back to the type glyph with no icon to show', () => {
    const plain = '<span class="wallet-hero-badge">glyph</span>';
    expect(renderToStaticMarkup(<WalletBadge wallet={{ userId: 'u1', notificationPackage: 'com.none' }} size={48} radius={14}>{glyph}</WalletBadge>)).toBe(plain);
    expect(renderToStaticMarkup(<WalletBadge wallet={undefined} size={48} radius={14}>{glyph}</WalletBadge>)).toBe(plain);
  });
});
