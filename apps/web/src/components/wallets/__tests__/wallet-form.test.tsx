import { planWalletCreate } from '@repo/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { editWalletDraft, endRename, newWalletDraft, WalletForm, walletToCreate, type WalletDraft } from '../wallet-form';

const none = () => {};
const touchNGo: WalletDraft = { name: 'Touch N Go', type: 'ewallet', currency: 'MYR', balance: '', colourId: 'violet-dusk', finish: 'holo' };

function form(props: { editing: boolean; draft: WalletDraft; alertsFrom?: string | null; finishes?: boolean }) {
  return renderToStaticMarkup(<WalletForm finishes {...props} onDraft={none} onSave={none} onClose={none} balanceMinor={9396} />);
}

const count = (html: string, text: string) => html.split(text).length - 1;

describe('renaming on the card', () => {
  it('keeps the typed name on Enter', () => {
    expect(endRename('Enter', 'Touch N Go eWallet', 'Touch N Go')).toBe('Touch N Go eWallet');
  });

  it('puts the name from before back on Escape', () => {
    expect(endRename('Escape', 'Touch N', 'Touch N Go')).toBe('Touch N Go');
  });

  it('goes on typing on any other key', () => {
    expect(endRename('a', 'Touch N', 'Touch N Go')).toBeNull();
  });

  it('is the card title, a labelled field of at most 30 characters', () => {
    const html = form({ editing: true, draft: touchNGo });
    expect(html).toContain('aria-label="Wallet name"');
    expect(html).toContain('maxLength="30"');
    expect(html).toContain('value="Touch N Go"');
  });
});

describe('Edit wallet', () => {
  const html = form({ editing: true, draft: touchNGo, alertsFrom: 'TNG eWallet' });

  it('says the name and the type once, on the card', () => {
    expect(count(html, 'Touch N Go')).toBe(1);
    expect(count(html, '>Digital wallet<')).toBe(1);
  });

  it('shows the balance and the locked currency on the card', () => {
    expect(html).toContain('RM93.96');
    expect(html).toContain('aria-label="Currency, MYR. A wallet keeps its currency."');
  });

  it("badges a wallet linked to a banking app with its type's glyph, as the web has no app's icon", () => {
    expect(html).toContain('data-icon="wallet"');
  });

  it('badges the type picked before Save', () => {
    expect(form({ editing: true, draft: { ...touchNGo, type: 'cash' } })).toContain('data-icon="cash"');
  });

  it('offers a colour and a finish row', () => {
    expect(html).toContain('>Colour<');
    expect(html).toContain('>Finish<');
  });
});

describe('New wallet', () => {
  const html = form({ editing: false, draft: newWalletDraft('MYR') });

  it('types the starting balance on the card, in the picked currency', () => {
    expect(html).toContain('aria-label="Starting balance in MYR"');
    expect(html).toContain('aria-label="Currency: MYR');
  });

  it('offers a finish row under Colour once the server keeps one', () => {
    expect(html.indexOf('>Finish<')).toBeGreaterThan(html.indexOf('>Colour<'));
    expect(form({ editing: false, draft: newWalletDraft('MYR'), finishes: false })).not.toContain('>Finish<');
  });

  it('creates the wallet in the finish picked', () => {
    const ctx = { userId: 'me', now: '2026-12-07T00:00:00.000Z', newId: () => 'new', isMigrated: () => true };
    const plan = planWalletCreate(walletToCreate({ ...newWalletDraft('MYR'), name: ' Holiday ', balance: '12.50', finish: 'grain' }), ctx);
    expect(plan.kind === 'writes' && plan.writes.insert?.[0]?.row).toMatchObject({ name: 'Holiday', initial_balance: '12.50', finish: 'grain', card_style_id: 'citrus-pop' });
  });

  it("starts from a saved wallet's name and type on Edit", () => {
    const draft = editWalletDraft({ name: 'Maybank', type: 'bank', currency: 'MYR', cardStyleId: 'citrus-pop', finish: 'plain' } as Parameters<typeof editWalletDraft>[0]);
    expect(form({ editing: true, draft })).toContain('data-icon="bank"');
  });
});

describe('the colour swatches', () => {
  const html = form({ editing: false, draft: newWalletDraft('MYR') });
  const swatch = (label: string) => html.match(new RegExp(`aria-label="${label}"[^>]*style="background:([^"]+)"`))?.[1];

  it('wear the tint the card wears, not the stored hex', () => {
    expect([swatch('Mint'), swatch('Neutral'), swatch('Coral')]).toEqual(['var(--color-mint)', 'var(--color-sand)', 'var(--color-coral)']);
  });

  it('offer Mint once, ringing it for a wallet saved as Mint shade', () => {
    const html = form({ editing: true, draft: { ...newWalletDraft('MYR'), colourId: 'midnight-mint' } });
    expect(html).not.toContain('aria-label="Mint shade"');
    expect(html).toMatch(/aria-checked="true" aria-label="Mint"/);
  });

  it('match the card for the colour picked', () => {
    const neutral = form({ editing: false, draft: { ...newWalletDraft('MYR'), colourId: 'slate-steel' } });
    expect(neutral).toContain('--wallet-tint:var(--color-sand)');
  });
});
