import type { ReportContext } from '@repo/types';
import { lastSentryEventId } from '@/lib/sentry';

type Browser = { userAgent: string; userAgentData?: { platform?: string } };

/**
 * What a report carries without asking: the deployed commit, the browser, the page it was sent from,
 * and the last error Sentry sent from this tab when there is one.
 */
export function reportContext(
  route: string,
  browser: Browser = navigator,
  sentryEventId: string | null = lastSentryEventId(),
): ReportContext {
  return {
    platform: 'web',
    appVersion: null,
    build: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || null,
    osVersion: browser.userAgentData?.platform || null,
    device: browser.userAgent.slice(0, 300) || null,
    route: route.slice(0, 300),
    ...(sentryEventId && { sentryEventId }),
  };
}
