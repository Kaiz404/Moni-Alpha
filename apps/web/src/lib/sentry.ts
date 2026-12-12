import { scrubErrorText } from '@repo/core/error-text';
import type { Breadcrumb, ErrorEvent, init } from '@sentry/nextjs';

type SentryOptions = NonNullable<Parameters<typeof init>[0]>;

/** Unset, Sentry never loads: no SDK, no requests, the app as it was before Sentry. */
export const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN || null;

const DROPPED_BREADCRUMBS = new Set(['console', 'ui.click', 'ui.input', 'ui.keypress']);

/** Page-load tracing runs even at a zero sample rate, and the culture context sends the time zone, a coarse location. */
const DROPPED_INTEGRATIONS = new Set(['BrowserTracing', 'CultureContext']);

const NETWORK_NOISE =
  /Failed to fetch|NetworkError when attempting to fetch resource|Network request failed|Load failed|fetch failed|ChunkLoadError|Loading (CSS )?chunk [\w-]+ failed|AbortError|The operation was aborted|The user aborted a request/;

/** A URL without its query string or fragment, where search words, tokens and codes travel. */
export function scrubUrl(url: string): string {
  return url.replace(/[?#].*$/, '');
}

/** Clicks and typing can carry what is on screen, and console lines anything; navigation and requests keep only their paths. */
export function keepBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  if (breadcrumb.category && DROPPED_BREADCRUMBS.has(breadcrumb.category)) return null;
  const kept = breadcrumb.message === undefined ? breadcrumb : { ...breadcrumb, message: scrubErrorText(breadcrumb.message) };
  const data = breadcrumb.data;
  if (!data) return kept;
  return {
    ...kept,
    data: {
      ...(typeof data.url === 'string' && { url: scrubUrl(data.url) }),
      ...(typeof data.from === 'string' && { from: scrubUrl(data.from) }),
      ...(typeof data.to === 'string' && { to: scrubUrl(data.to) }),
      ...(data.method !== undefined && { method: data.method }),
      ...(data.status_code !== undefined && { status_code: data.status_code }),
    },
  };
}

/** Offline blips and dropped requests: the app already says so on screen, and they would eat the free quota. */
export function isNetworkNoise(event: ErrorEvent, online: boolean): boolean {
  if (!online) return true;
  return (event.exception?.values ?? []).some((value) => NETWORK_NOISE.test(`${value.type ?? ''}: ${value.value ?? ''}`));
}

/**
 * What leaves for Sentry: the error, the page path, the browser and the Supabase user id. No query
 * strings, cookies, headers but the user agent, request bodies, IP address or user fields but the id,
 * and no numbers or quoted text in the error's words, where amounts and names travel.
 */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  const request = event.request;
  const userAgent = request?.headers?.['user-agent'] ?? request?.headers?.['User-Agent'];
  return {
    ...event,
    ...(event.message !== undefined && { message: scrubErrorText(event.message) }),
    ...(event.exception?.values && {
      exception: {
        ...event.exception,
        values: event.exception.values.map((value) => (value.value === undefined ? value : { ...value, value: scrubErrorText(value.value) })),
      },
    }),
    ...(request && {
      request: {
        ...(request.url && { url: scrubUrl(request.url) }),
        ...(request.method && { method: request.method }),
        ...(userAgent && { headers: { 'User-Agent': userAgent } }),
      },
    }),
    ...(event.user && { user: event.user.id === undefined ? {} : { id: event.user.id } }),
    ...(event.breadcrumbs && {
      breadcrumbs: event.breadcrumbs.flatMap((breadcrumb) => keepBreadcrumb(breadcrumb) ?? []),
    }),
  };
}

function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

/**
 * SDK 11's replacement for `sendDefaultPii: false`, stricter: its defaults collect all of these, and
 * `userInfo: false` also stops Sentry inferring the IP address (and from it, a location).
 */
const DATA_COLLECTION: SentryOptions['dataCollection'] = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: { allow: ['user-agent'] }, response: false },
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
};

/** One configuration for the browser, the server and the edge, so the privacy line is written once. */
export function sentryOptions(dsn: string): SentryOptions {
  return {
    dsn,
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV || 'development',
    release: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA || undefined,
    dataCollection: DATA_COLLECTION,
    // The default rewrites the app's own "Failed to fetch" errors, which the app reads.
    enhanceFetchErrorMessages: false,
    tracesSampleRate: 0,
    tracePropagationTargets: [],
    integrations: (defaults) => defaults.filter((integration) => !DROPPED_INTEGRATIONS.has(integration.name)),
    maxBreadcrumbs: 30,
    beforeBreadcrumb: keepBreadcrumb,
    beforeSend: (event) => (isNetworkNoise(event, isOnline()) ? null : scrubEvent(event)),
  };
}

type SentryHandle = { lastEventId(): string | undefined; captureException(error: unknown): unknown };

let browserSentry: SentryHandle | null = null;

/** Called once the browser SDK has started, so the app can reach it without loading it. */
export function attachBrowserSentry(handle: SentryHandle): void {
  browserSentry = handle;
}

/** The id of the last error this tab sent, so a report can point at it. Null while Sentry is off. */
export function lastSentryEventId(): string | null {
  return browserSentry?.lastEventId() ?? null;
}

/** Errors an error boundary caught never reach the global handlers; send them by hand. */
export function captureSentryError(error: unknown): void {
  browserSentry?.captureException(error);
}
