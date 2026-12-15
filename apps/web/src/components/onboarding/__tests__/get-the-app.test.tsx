import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GetTheApp, GetTheAppCard } from '../get-the-app';

const LISTING = 'https://play.google.com/store/apps/details?id=app.moni';

describe('Get the app', () => {
  it('is not offered while the Play link is unconfirmed', () => {
    expect(renderToStaticMarkup(<GetTheApp link={null} />)).toBe('');
  });

  it('is offered once the link is confirmed', () => {
    expect(renderToStaticMarkup(<GetTheApp link={LISTING} />)).toContain('>Get the app</button>');
  });

  it('shows the listing as a QR and links the Play badge to it', () => {
    const html = renderToStaticMarkup(<GetTheAppCard link={LISTING} />);
    expect(html).toContain('aria-label="MoniCat on Google Play"');
    expect(html).toContain(`href="${LISTING}"`);
  });
});
