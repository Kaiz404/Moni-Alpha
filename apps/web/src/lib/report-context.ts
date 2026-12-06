import type { ReportContext } from '@repo/types';

type Browser = { userAgent: string; userAgentData?: { platform?: string } };

/** What a report carries without asking: the deployed commit, the browser and the page it was sent from. */
export function reportContext(route: string, browser: Browser = navigator): ReportContext {
  return {
    platform: 'web',
    appVersion: null,
    build: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || null,
    osVersion: browser.userAgentData?.platform || null,
    device: browser.userAgent.slice(0, 300) || null,
    route: route.slice(0, 300),
  };
}
