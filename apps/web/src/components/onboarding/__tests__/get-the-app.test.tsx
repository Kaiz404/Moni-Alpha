import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GetTheAppCard } from '../get-the-app';

describe('Get the app', () => {
  it('hides the QR while the Play link is unconfirmed, and keeps the Play badge', () => {
    const html = renderToStaticMarkup(<GetTheAppCard link={null} />);
    expect(html).not.toContain('Moni on Google Play');
    expect(html).not.toContain('camera');
    expect(html).toContain('Google Play');
    expect(html).toContain('aria-disabled="true"');
  });

  it('shows the listing as a QR once the link is confirmed', () => {
    const html = renderToStaticMarkup(<GetTheAppCard link="https://play.google.com/store/apps/details?id=app.moni" />);
    expect(html).toContain('aria-label="Moni on Google Play"');
    expect(html).toContain('href="https://play.google.com/store/apps/details?id=app.moni"');
  });
});
