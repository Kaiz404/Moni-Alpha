import type { ErrorEvent } from '@sentry/nextjs';
import { describe, expect, it } from 'vitest';
import { reportContext } from '../report-context';
import { isNetworkNoise, keepBreadcrumb, scrubEvent, scrubUrl, sentryOptions } from '../sentry';

const browser = { userAgent: 'Mozilla/5.0 Test' };

describe('the privacy line', () => {
  it('cuts query strings and fragments from URLs', () => {
    expect(scrubUrl('https://moni.app/activity?q=grab%20food&month=2026-10#row-3')).toBe('https://moni.app/activity');
    expect(scrubUrl('/home')).toBe('/home');
  });

  it('keeps only the path, method and user agent of a request, and only the id of a user', () => {
    const event: ErrorEvent = {
      type: undefined,
      request: {
        url: 'https://moni.app/auth/callback?code=secret',
        method: 'GET',
        query_string: 'code=secret',
        cookies: { 'sb-access-token': 'token' },
        headers: { 'user-agent': 'Mozilla/5.0 Test', cookie: 'sb=token', referer: 'https://moni.app/activity?q=rent' },
        data: { amount: 42 },
      },
      user: { id: 'user-1', email: 'someone@example.com', ip_address: '1.2.3.4', username: 'someone' },
    };
    expect(scrubEvent(event)).toEqual({
      type: undefined,
      request: { url: 'https://moni.app/auth/callback', method: 'GET', headers: { 'User-Agent': 'Mozilla/5.0 Test' } },
      user: { id: 'user-1' },
    });
  });

  it('drops console, click and typing breadcrumbs and strips the rest to their paths', () => {
    expect(keepBreadcrumb({ category: 'console', message: 'spent RM 42 at Grab' })).toBeNull();
    expect(keepBreadcrumb({ category: 'ui.click', message: 'button.wallet-row' })).toBeNull();
    expect(keepBreadcrumb({ category: 'ui.input', message: 'input.search' })).toBeNull();
    expect(
      keepBreadcrumb({
        category: 'fetch',
        data: { method: 'GET', url: 'https://x.supabase.co/rest/v1/transactions?merchant=eq.Grab', status_code: 200, request_body_size: 10 },
      }),
    ).toEqual({ category: 'fetch', data: { method: 'GET', url: 'https://x.supabase.co/rest/v1/transactions', status_code: 200 } });
    expect(keepBreadcrumb({ category: 'navigation', data: { from: '/activity?q=rent', to: '/home' } })).toEqual({
      category: 'navigation',
      data: { from: '/activity', to: '/home' },
    });
  });

  it('scrubs the breadcrumbs an event carries', () => {
    const event: ErrorEvent = {
      type: undefined,
      breadcrumbs: [{ category: 'console', message: 'chat: how much on food' }, { category: 'navigation', data: { to: '/budget?month=10' } }],
    };
    expect(scrubEvent(event).breadcrumbs).toEqual([{ category: 'navigation', data: { to: '/budget' } }]);
  });

  it("drops amounts and quoted names from the error's words and its breadcrumbs", () => {
    const event: ErrorEvent = {
      type: undefined,
      message: 'Could not save RM 42.50 at "Grab Food"',
      exception: { values: [{ type: 'Error', value: "Invalid enum value. Expected 'expense', received 'Maybank Savings'" }] },
      breadcrumbs: [{ category: 'navigation', message: 'moved 1.234,56 to Tesco', data: { to: '/home' } }],
    };
    expect(scrubEvent(event)).toEqual({
      type: undefined,
      message: 'Could not save [n] at [text]',
      exception: { values: [{ type: 'Error', value: 'Invalid enum value. Expected [text], received [text]' }] },
      breadcrumbs: [{ category: 'navigation', message: 'moved [n] to Tesco', data: { to: '/home' } }],
    });
  });

  it('drops network failures and anything sent while offline', () => {
    const fetchFailed: ErrorEvent = { type: undefined, exception: { values: [{ type: 'TypeError', value: 'Failed to fetch' }] } };
    const safariFailed: ErrorEvent = { type: undefined, exception: { values: [{ type: 'TypeError', value: 'Load failed' }] } };
    const chunk: ErrorEvent = { type: undefined, exception: { values: [{ type: 'ChunkLoadError', value: 'Loading chunk 123 failed.' }] } };
    const real: ErrorEvent = { type: undefined, exception: { values: [{ type: 'TypeError', value: "Cannot read properties of undefined (reading 'id')" }] } };
    expect(isNetworkNoise(fetchFailed, true)).toBe(true);
    expect(isNetworkNoise(safariFailed, true)).toBe(true);
    expect(isNetworkNoise(chunk, true)).toBe(true);
    expect(isNetworkNoise(real, true)).toBe(false);
    expect(isNetworkNoise(real, false)).toBe(true);
  });

  it('collects no user info, IP, local variables or query strings, and sends no traces or trace headers', () => {
    const options = sentryOptions('https://key@o1.ingest.de.sentry.io/1');
    expect(options.dataCollection?.userInfo).toBe(false);
    expect(options.dataCollection?.stackFrameVariables).toBe(false);
    expect(options.dataCollection?.urlQueryParams).toBe(false);
    expect(options.tracesSampleRate).toBe(0);
    expect(options.tracePropagationTargets).toEqual([]);
    const integrations = options.integrations as (defaults: { name: string }[]) => { name: string }[];
    expect(integrations([{ name: 'GlobalHandlers' }, { name: 'BrowserTracing' }, { name: 'CultureContext' }])).toEqual([{ name: 'GlobalHandlers' }]);
    expect(options.beforeSend?.({ type: undefined, exception: { values: [{ type: 'TypeError', value: 'Failed to fetch' }] } }, {})).toBeNull();
  });
});

describe('a report', () => {
  it('carries the last Sentry event id when there is one, and no key when Sentry is off', () => {
    expect(reportContext('/home', browser, '0123456789abcdef0123456789abcdef').sentryEventId).toBe('0123456789abcdef0123456789abcdef');
    expect(Object.keys(reportContext('/home', browser, null))).toEqual(['platform', 'appVersion', 'build', 'osVersion', 'device', 'route']);
  });
});
