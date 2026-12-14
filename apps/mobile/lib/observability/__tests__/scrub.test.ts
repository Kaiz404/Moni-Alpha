import type { ErrorEvent, TransactionEvent } from '@sentry/react-native';

import { scrubBreadcrumb, scrubEvent, scrubTransaction } from '../scrub';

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
      message: 'Opened review for [n]',
      data: undefined,
    });
  });
});

describe('error events', () => {
  const event = (over: Partial<ErrorEvent>): ErrorEvent => ({ type: undefined, ...over });

  it("keeps the device's model and drops its time zone and locale", () => {
    const scrubbed = scrubEvent(
      event({
        contexts: { device: { model: 'Redmi Note 13 Pro 5G', timezone: 'Asia/Kuala_Lumpur', locale: 'ms_MY' } },
      }),
    );
    expect(scrubbed?.contexts).toEqual({ device: { model: 'Redmi Note 13 Pro 5G' } });
  });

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
      message: 'Paid [n]',
      exception: { values: [{ type: 'Error', value: 'Total [n] did not match [n]' }] },
      user: { id: 'user-1' },
      request: { url: 'https://api.moni.app/v1/extract' },
      breadcrumbs: [{ category: 'navigation', message: 'review', data: undefined }],
      transaction: undefined,
      extra: undefined,
      contexts: undefined,
    });
  });

  it('sends nothing of a rejected PostgREST error but its type, and keeps only the device, OS, app, runtime and trace contexts', () => {
    const contexts = {
      app: { app_version: '1.4.0' },
      device: { model: 'Redmi Note 13' },
      os: { name: 'Android', version: '14' },
      runtime: { name: 'Hermes' },
      trace: { trace_id: 'a1', span_id: 'b2' },
      culture: { timezone: 'Asia/Kuala_Lumpur' },
      react_native_context: { component_stack: 'in WalletForm' },
      wallet: { name: 'Maybank Savings' },
    };
    expect(
      scrubEvent(
        event({
          transaction: '/wallet/42',
          exception: {
            values: [
              {
                type: 'Error',
                value: 'Object captured as promise rejection with keys: code, details, hint, message',
                stacktrace: { frames: [{ filename: 'app:///index.bundle', function: 'saveWallet', lineno: 120 }] },
              },
            ],
          },
          extra: {
            __serialized__: {
              code: '23505',
              details: 'Key (user_id, name)=(4f1c, Maybank Savings) already exists.',
              message: 'duplicate key value violates unique constraint "wallets_user_id_name_key"',
            },
          },
          contexts,
        }),
      ),
    ).toEqual({
      type: undefined,
      message: undefined,
      transaction: '/wallet/[n]',
      user: undefined,
      request: undefined,
      extra: undefined,
      contexts: {
        app: { app_version: '1.4.0' },
        device: { model: 'Redmi Note 13' },
        os: { name: 'Android', version: '14' },
        runtime: { name: 'Hermes' },
        trace: { trace_id: 'a1', span_id: 'b2' },
      },
      exception: {
        values: [
          {
            type: 'Error',
            value: 'Object captured as promise rejection with keys: code, details, hint, message',
            stacktrace: { frames: [{ filename: 'app:///index.bundle', function: 'saveWallet', lineno: 120 }] },
          },
        ],
      },
      breadcrumbs: undefined,
    });
  });
});

describe('the capture span', () => {
  it('keeps its own name and trace, and drops what the SDK adds about the user and the request', () => {
    const span: TransactionEvent = {
      type: 'transaction',
      transaction: 'capture.alert',
      contexts: {
        trace: { trace_id: 'a1', span_id: 'b2', data: { outcome: 'auto_added', ran_in: 'headless' } },
        culture: { locale: 'ms-MY' },
      },
      extra: { note: 'Maybank Savings' },
      user: { id: 'user-1', email: 'a@b.c' },
      request: { url: 'https://api.moni.app/v1/extract?wallet=Maybank' },
      breadcrumbs: [{ category: 'navigation', message: 'review' }],
    };
    expect(scrubTransaction(span)).toEqual({
      type: 'transaction',
      transaction: 'capture.alert',
      contexts: {
        trace: { trace_id: 'a1', span_id: 'b2', data: { outcome: 'auto_added', ran_in: 'headless' } },
      },
      extra: undefined,
      user: { id: 'user-1' },
      request: undefined,
      breadcrumbs: undefined,
    });
  });
});
