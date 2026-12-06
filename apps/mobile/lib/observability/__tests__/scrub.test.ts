import type { ErrorEvent, TransactionEvent } from '@sentry/react-native';
import { z } from 'zod';

import { scrubBreadcrumb, scrubEvent, scrubText, scrubTransaction } from '../scrub';

describe('error text', () => {
  it('scrubs only the first 2000 characters, quickly, however the text is built', () => {
    const started = Date.now();
    const scrubbed = scrubText('=('.repeat(50_000));
    expect(Date.now() - started).toBeLessThan(500);
    expect(scrubbed.length).toBeLessThanOrEqual(2000);
  });

  it('turns every amount into [n], in any format and currency', () => {
    expect(
      [
        'RM12.50',
        '12,50',
        '1.234,56',
        '12.50MYR',
        'Rp 50.000',
        '₱1,250',
        '฿120',
        '₹ 499',
        'JPY 1200',
        'US$ 9.99',
        'RM -3',
      ].map((amount) => scrubText(`paid ${amount} today`)),
    ).toEqual(Array(11).fill('paid [n] today'));
    expect(scrubText('spent 45')).toBe('spent [n]');
    expect(scrubText('spent 45.')).toBe('spent [n].');
  });

  it('keeps the words around a number, codes inside a word and apostrophes', () => {
    expect(scrubText("Can't read SQLSTATE 23505 after 3 tries")).toBe("Can't read SQLSTATE [n] after [n] tries");
  });

  it('turns quoted strings into [text], whichever quotes they use', () => {
    expect(
      scrubText(`wallet 'Maybank Savings' or "Grab Pay", “Kedai ABC” and ‘Tesco’; 'Ali's Mart' too`),
    ).toBe('wallet [text] or [text], [text] and [text]; [text] too');
  });

  it("keeps a Postgres duplicate key's columns and drops its values", () => {
    expect(
      scrubText(
        'duplicate key value violates unique constraint "wallets_user_id_name_key"\n' +
          'Key (user_id, name)=(4f1c2d3e-0000-4000-8000-000000000001, Maybank Savings (joint)) already exists.',
      ),
    ).toBe('duplicate key value violates unique constraint [text]\nKey (user_id, name)=([values]) already exists.');
  });

  it('drops the value a zod enum error quotes', () => {
    const result = z.enum(['expense', 'income']).safeParse('Maybank Savings');
    expect(result.success).toBe(false);
    const message = result.error!.message;
    expect(message).toContain('Maybank Savings');
    expect(scrubText(message)).not.toMatch(/Maybank|expense|income|\d/);
    expect(scrubText("Invalid enum value. Expected 'expense' | 'income', received 'Maybank Savings'")).toBe(
      'Invalid enum value. Expected [text] | [text], received [text]',
    );
  });

  it('is stable when run twice', () => {
    const once = scrubText('Key (a)=(RM 5) and \'x\' at 12.50');
    expect(scrubText(once)).toBe(once);
    expect(once).toBe('Key (a)=([values]) and [text] at [n]');
  });
});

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
