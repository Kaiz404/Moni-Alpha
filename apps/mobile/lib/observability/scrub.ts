import type { Breadcrumb, ErrorEvent, Event } from '@sentry/react-native';

/**
 * The privacy line (#202): no amounts, merchant or wallet names, notification or chat text, or
 * location leave the phone. Request URLs lose their query (Supabase filters carry ids and names),
 * breadcrumbs keep only their kind and the request's method, status and path, console lines and
 * `extra` never go, and error text loses every number, quoted string and Postgres value tuple.
 */

/** Postgres's `Key (user_id, name)=(…, Maybank Savings)`, to the end of the line, parentheses inside included. */
const VALUE_TUPLE = /=\s*\([^\n]*\)/g;
/** An opening single quote after a letter is an apostrophe; a closing one is not followed by a letter. */
const QUOTED = /(^|[^A-Za-z0-9])'(?:[^'\n]|'(?=[A-Za-z]))*'|"[^"\n]*"|“[^”\n]*”|‘[^’\n]*’/g;
const CURRENCY_SYMBOL = '[$€£¥₹₱฿₩₫₦₺₽¢]';
/** Digits with . and , in any grouping, with a currency code or symbol on either side. */
const NUMBER = new RegExp(
  `(?:(?:\\b(?:[A-Z]{3}|RM|Rp|Rs|kr|[A-Z]{1,3}\\$)|${CURRENCY_SYMBOL})\\s?)?-?\\d(?:[\\d.,]*\\d)?(?:\\s?(?:[A-Z]{3}\\b|${CURRENCY_SYMBOL}))?`,
  'g',
);

// Error text is short; the cap keeps a pathological value from stalling the headless JS thread.
const MAX_TEXT = 2000;

export function scrubText(text: string): string {
  return text
    .slice(0, MAX_TEXT)
    .replace(VALUE_TUPLE, '=([values])')
    .replace(QUOTED, (match, before: string | undefined) => `${before ?? ''}[text]`)
    .replace(NUMBER, '[n]');
}

const scrubOptional = (text: string | undefined) => (text === undefined ? undefined : scrubText(text));

/** Scheme, host and path. */
export function scrubUrl(url: string): string {
  return url.replace(/[?#].*$/, '');
}

const KEPT_BREADCRUMB_DATA = ['method', 'status_code'] as const;

export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  if (breadcrumb.category === 'console') return null;
  const data: Record<string, unknown> = {};
  for (const key of KEPT_BREADCRUMB_DATA) {
    if (breadcrumb.data?.[key] !== undefined) data[key] = breadcrumb.data[key];
  }
  if (typeof breadcrumb.data?.url === 'string') data.url = scrubUrl(breadcrumb.data.url);
  return {
    ...breadcrumb,
    message: scrubOptional(breadcrumb.message),
    data: Object.keys(data).length ? data : undefined,
  };
}

const NETWORK_NOISE = [
  /network request failed/i,
  /failed to fetch/i,
  /network ?error/i,
  /the network connection was lost/i,
  /request timed out|timeout of \d+ms exceeded/i,
  /AuthRetryableFetchError/,
  /^AbortError/,
];

/** A phone that is offline or on a weak signal, not a bug in Moni. */
export function isNetworkNoise(event: ErrorEvent): boolean {
  return (event.exception?.values ?? []).some((exception) => {
    const line = `${exception.type ?? ''}: ${exception.value ?? ''}`;
    return NETWORK_NOISE.some((pattern) => pattern.test(line));
  });
}

/** What Sentry needs to group a crash by device, OS, build and engine, and to tie a span to its trace. */
const KEPT_CONTEXTS = new Set(['app', 'device', 'os', 'runtime', 'trace']);

function keptContexts(contexts: Event['contexts']): Event['contexts'] {
  if (!contexts) return contexts;
  const kept = Object.fromEntries(Object.entries(contexts).filter(([key]) => KEPT_CONTEXTS.has(key)));
  // A time zone and locale say roughly where the user is.
  if (kept.device) {
    const { timezone: _timezone, locale: _locale, ...device } = kept.device as Record<string, unknown>;
    kept.device = device;
  }
  return kept;
}

export function scrubEvent(event: ErrorEvent): ErrorEvent | null {
  if (isNetworkNoise(event)) return null;
  const id = event.user?.id;
  return {
    ...event,
    message: scrubOptional(event.message),
    transaction: scrubOptional(event.transaction),
    user: id === undefined ? undefined : { id },
    request: event.request?.url ? { url: scrubUrl(event.request.url) } : undefined,
    extra: undefined,
    contexts: keptContexts(event.contexts),
    exception: event.exception && {
      ...event.exception,
      values: event.exception.values?.map((exception) => ({
        ...exception,
        value: scrubOptional(exception.value),
      })),
    },
    breadcrumbs: event.breadcrumbs
      ?.map(scrubBreadcrumb)
      .filter((breadcrumb): breadcrumb is Breadcrumb => breadcrumb !== null),
  };
}

/** The capture span: Moni sets its name and attributes, so only what the SDK adds is cut. */
export function scrubTransaction<T extends Event>(event: T): T {
  return {
    ...event,
    transaction: scrubOptional(event.transaction),
    breadcrumbs: undefined,
    request: undefined,
    extra: undefined,
    contexts: keptContexts(event.contexts),
    user: event.user?.id === undefined ? undefined : { id: event.user.id },
  };
}
