import { formChanged } from '@repo/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { newWalletDraft, type WalletDraft } from '@/components/wallets/wallet-form';
import { useDiscardGuard, warnBeforeLeaving } from '../use-discard-guard';

/** A New wallet panel opened with `opened`, holding `now`, whose close (Esc, ‹ Back, the scrim) is pressed once. */
function close(opened: WalletDraft, now: WalletDraft): { closed: boolean; html: string } {
  let closed = false;
  let pressed = false;
  function Panel() {
    const leave = useDiscardGuard(formChanged(opened, now), () => {
      closed = true;
    });
    if (!pressed) {
      pressed = true;
      leave.ask();
    }
    return <>{leave.dialog}</>;
  }
  const html = renderToStaticMarkup(<Panel />);
  return { closed, html };
}

const opened = newWalletDraft('MYR');

describe('closing a side panel form (#264)', () => {
  it('closes at once when nothing changed', () => {
    expect(close(opened, { ...opened })).toEqual({ closed: true, html: '' });
  });

  it('closes at once when a field was changed and changed back', () => {
    expect(formChanged(opened, { ...opened, name: 'Holiday fund' })).toBe(true);
    expect(close(opened, { ...opened, name: '' })).toEqual({ closed: true, html: '' });
  });

  it('stays open and asks Discard changes? with Keep editing and Discard when a field changed', () => {
    const { closed, html } = close(opened, { ...opened, name: 'Holiday fund' });
    expect(closed).toBe(false);
    expect(html).toContain('>Discard changes?</h2>');
    expect(html).toContain('>Keep editing<span class="kbd">Esc</span></button>');
    expect(html).toContain('</svg>Discard</button>');
    expect(html).not.toContain('confirm-line');
  });

  it('makes the browser ask before the tab closes', () => {
    const event = new Event('beforeunload', { cancelable: true }) as BeforeUnloadEvent;
    warnBeforeLeaving(event);
    expect(event.defaultPrevented).toBe(true);
  });
});
