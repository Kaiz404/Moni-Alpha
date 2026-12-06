/** What a run tells its Sentry cron monitor: that it started, then how it ended. */
export type CronStatus = 'in_progress' | 'ok' | 'error';

/** Sends one run's check-ins. It never throws and gives up after its timeout, so the job never waits on Sentry. */
export type CheckIn = (status: CronStatus) => Promise<void>;

/**
 * The check-ins of one run of the cron monitor `slug`, sent to the HTTP check-in endpoint the DSN names.
 * Without a usable DSN it sends nothing, and the monitor reports the run as missed.
 */
export function cronRun(
  dsn: string | undefined,
  slug: string,
  { fetch: send = fetch, timeoutMs = 3000 }: { fetch?: typeof fetch; timeoutMs?: number } = {},
): CheckIn {
  const endpoint = checkInUrl(dsn, slug);
  if (!endpoint) {
    console.error(`${slug}: SENTRY_CRON_DSN is not a DSN, so Sentry hears nothing of this run`);
    return () => Promise.resolve();
  }
  const checkInId = crypto.randomUUID();
  return async (status) => {
    const url = new URL(endpoint);
    url.searchParams.set('check_in_id', checkInId);
    url.searchParams.set('status', status);
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Raced as well as aborted, so a request that ignores the abort still cannot hold the run.
    const gaveUp = new Promise<null>((resolve) => {
      timer = setTimeout(() => (controller.abort(), resolve(null)), timeoutMs);
    });
    try {
      const response = await Promise.race([send(url, { signal: controller.signal }), gaveUp]);
      if (!response) console.error(`${slug}: Sentry check-in ${status} timed out after ${timeoutMs} ms`);
      else if (!response.ok) console.error(`${slug}: Sentry check-in ${status} answered ${response.status}`);
      await response?.body?.cancel();
    } catch (error) {
      console.error(`${slug}: Sentry check-in ${status} failed (${error instanceof Error ? error.name : 'unknown'})`);
    } finally {
      clearTimeout(timer);
    }
  };
}

function checkInUrl(dsn: string | undefined, slug: string): URL | null {
  try {
    const { protocol, username: key, host, pathname } = new URL(dsn ?? '');
    const projectId = pathname.replace(/^\/+|\/+$/g, '');
    if (!key || !/^\d+$/.test(projectId)) return null;
    return new URL(`${protocol}//${host}/api/${projectId}/cron/${slug}/${key}/`);
  } catch {
    return null;
  }
}
