import type { Breadcrumb, ErrorEvent } from '@sentry/react-native';

/**
 * The privacy line (#202): no amounts, merchant or wallet names, notification or chat text, or
 * location leave the phone. Request URLs lose their query (Supabase filters carry ids and names),
 * breadcrumbs keep only their kind and the request's method, status and path, and console lines,
 * which Moni writes freely, never go.
 */

const AMOUNT = /(?:\b(?:RM|MYR|USD|SGD|IDR|EUR|GBP)|[$€£¥])\s?-?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*\.\d{2}\b/gi;

export function scrubText(text: string): string {
  return text.replace(AMOUNT, '[amount]');
}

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
    message: breadcrumb.message === undefined ? undefined : scrubText(breadcrumb.message),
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

export function scrubEvent(event: ErrorEvent): ErrorEvent | null {
  if (isNetworkNoise(event)) return null;
  const id = event.user?.id;
  return {
    ...event,
    message: event.message === undefined ? undefined : scrubText(event.message),
    user: id === undefined ? undefined : { id },
    request: event.request?.url ? { url: scrubUrl(event.request.url) } : undefined,
    exception: event.exception && {
      ...event.exception,
      values: event.exception.values?.map((exception) => ({
        ...exception,
        value: exception.value === undefined ? undefined : scrubText(exception.value),
      })),
    },
    breadcrumbs: event.breadcrumbs
      ?.map(scrubBreadcrumb)
      .filter((breadcrumb): breadcrumb is Breadcrumb => breadcrumb !== null),
  };
}
