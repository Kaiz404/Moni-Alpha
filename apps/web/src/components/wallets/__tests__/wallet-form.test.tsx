import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { editWalletDraft, endRename, newWalletDraft, WalletForm, type WalletDraft } from '../wallet-form';

const none = () => {};
const touchNGo: WalletDraft = { name: 'Touch N Go', type: 'ewallet', currency: 'MYR', balance: '', colourId: 'violet-dusk', finish: 'holo' };

function form(props: { editing: boolean; draft: WalletDraft; alertsFrom?: string | null }) {
  return renderToStaticMarkup(<WalletForm {...props} onDraft={none} onSave={none} onClose={none} balanceMinor={9396} finishes />);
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

  it('offers no finish', () => {
    expect(html).not.toContain('>Finish<');
  });

  it("starts from a saved wallet's name and type on Edit", () => {
    const draft = editWalletDraft({ name: 'Maybank', type: 'bank', currency: 'MYR', cardStyleId: 'citrus-pop', finish: 'plain' } as Parameters<typeof editWalletDraft>[0]);
    expect(form({ editing: true, draft })).toContain('data-icon="bank"');
  });
});
