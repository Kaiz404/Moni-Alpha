import type { Instrumentation } from 'next';
import { SENTRY_DSN, sentryOptions } from '@/lib/sentry';

export async function register() {
  if (!SENTRY_DSN) return;
  const Sentry = await import('@sentry/nextjs');
  Sentry.init(sentryOptions(SENTRY_DSN));
}

export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!SENTRY_DSN) return;
  const Sentry = await import('@sentry/nextjs');
  Sentry.captureRequestError(...args);
};
