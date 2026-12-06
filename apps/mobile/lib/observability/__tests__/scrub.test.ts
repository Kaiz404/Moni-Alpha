import type { ErrorEvent } from '@sentry/react-native';

import { scrubBreadcrumb, scrubEvent } from '../scrub';

describe('breadcrumbs', () => {
  it('never keeps a console line', () => {
    expect(
      scrubBreadcrumb({ category: 'console', level: 'log', message: '[NotifCapture] stored com.maybank2u.life queued' }),
    ).toBeNull();
  });

  it("keeps a request's method, status and path, without its query or anything else", () => {
    expect(
      scrubBreadcrumb({
        type: 'http',
        category: 'fetch',
        data: {
          method: 'GET',
          status_code: 200,
          url: 'https://abc.supabase.co/rest/v1/wallets?select=*&name=eq.Maybank%20Savings',
          response_body_size: 900,
        },
      }),
    ).toEqual({
      type: 'http',
      category: 'fetch',
      message: undefined,
      data: { method: 'GET', status_code: 200, url: 'https://abc.supabase.co/rest/v1/wallets' },
    });
  });

  it('keeps a navigation crumb and takes amounts out of its message', () => {
    expect(scrubBreadcrumb({ category: 'navigation', message: 'Opened review for RM 12.50' })).toEqual({
      category: 'navigation',
      message: 'Opened review for [amount]',
      data: undefined,
    });
  });
});

describe('error events', () => {
  const event = (over: Partial<ErrorEvent>): ErrorEvent => ({ type: undefined, ...over });

  it('drops an error from a phone that is offline', () => {
    expect(
      scrubEvent(event({ exception: { values: [{ type: 'TypeError', value: 'Network request failed' }] } })),
    ).toBeNull();
    expect(
      scrubEvent(event({ exception: { values: [{ type: 'AuthRetryableFetchError', value: 'Failed to fetch' }] } })),
    ).toBeNull();
  });

  it('keeps a real error with amounts taken out, the user as an id only and the URL without its query', () => {
    expect(
      scrubEvent(
        event({
          message: 'Paid $8.40',
          exception: { values: [{ type: 'Error', value: 'Total 1,204.50 did not match RM12' }] },
          user: { id: 'user-1', email: 'a@b.c', ip_address: '1.2.3.4' },
          request: { url: 'https://api.moni.app/v1/extract?wallet=Maybank', headers: { a: 'b' } },
          breadcrumbs: [
            { category: 'console', message: 'secret' },
            { category: 'navigation', message: 'review' },
          ],
        }),
      ),
    ).toEqual({
      type: undefined,
      message: 'Paid [amount]',
      exception: { values: [{ type: 'Error', value: 'Total [amount] did not match [amount]' }] },
      user: { id: 'user-1' },
      request: { url: 'https://api.moni.app/v1/extract' },
      breadcrumbs: [{ category: 'navigation', message: 'review', data: undefined }],
    });
  });
});
