import { AI_USES } from '@repo/types';
import {
  peekPending,
  markProcessing,
  markDone,
  markError,
  markNeedsAi,
  markRetry,
  getPendingCount,
  releaseNeedsAi,
  requeueGaveUp,
  resumeInterrupted,
  type ProcessingQueueItem,
} from './processing-queue';
import { AI_CONSENT_REASON, aiUseAllowed } from '@repo/core';
import { currentAiConsent } from './consent/state';
import { runExtraction, type RunExtractionResult } from './run-extraction';
import { recordCapture } from '@/lib/notifications/capture-health';
import {
  captureStatusAfterExtraction,
  markCaptureStatus,
} from '@/lib/notifications/capture-status';
import {
  postAutoAddedNotification,
  postReviewNotification,
} from '@/lib/notifications/review-notification';
import { replanEvenings } from '@/lib/notifications/evening';
import { proposedTransactions$, transactions$ } from '@/lib/store';
import { ensureStoreSync, waitForSync } from '@/lib/store/headless-sync';
import MoniAndroidApps from '@/modules/moni-android-apps';
import {
  captureOutcome,
  captureSpan,
  currentRuntime,
  type CaptureRanIn,
} from '@/lib/observability/capture-span';
import { reportCaptureSpan, reportError } from '@/lib/observability/sentry';

const TAG = '[Queue]';
const NOTIF_TAG = '[NotifProc]';

const STAGE_ICONS: Record<string, string> = {
  extraction: '\u{1F3AF}',
  extractor: '\u{1F4E4}',
  creator: '\u{2705}',
};

function formatTraceEvent(event: {
  stage: string;
  event: string;
  details?: Record<string, unknown>;
}): string {
  const icon = STAGE_ICONS[event.stage] ?? '\u{25CF}';
  const detailStr = event.details
    ? ' ' +
      Object.entries(event.details)
        .map(([k, v]) => `${k}=${typeof v === 'string' ? v : JSON.stringify(v)}`)
        .join(' ')
    : '';
  return `  ${icon} [${event.stage}] ${event.event}${detailStr}`;
}

let active: Promise<void> | null = null;
/** A trigger that arrived during a run: the run looks at the queue once more before it ends. */
let again = false;
let heldResumed = false;
/** Where the run in progress started: the first trigger, which later ones join. */
let runFrom: CaptureRanIn = currentRuntime();
let retryTimer: ReturnType<typeof setTimeout> | null = null;

/** Whether Supabase accepted the rows this attempt wrote, or that a paired capture now lives in. */
function isSaved(result: RunExtractionResult): Promise<boolean> {
  const rowIds = [result.transactionId, result.proposalId, ...(result.pairedInto ?? [])].filter(
    (id): id is string => !!id,
  );
  return waitForSync([transactions$, proposedTransactions$], {
    rowIds: rowIds.length ? rowIds : undefined,
  });
}

/** The attempt that settles an alert: when it started, and how long the AI read took, if it ran. */
type Attempt = { startedAt: number; aiReadMs?: number };

/**
 * Records what became of an attempt. Returns the wait before the next run, if it has to retry.
 * A row only on this phone is not done: the process may be frozen or killed before it uploads,
 * and the retry finds the row and waits for it again.
 */
async function settle(
  item: ProcessingQueueItem,
  result: RunExtractionResult,
  attempt: Attempt,
): Promise<number | null> {
  if (!result.created && !result.skipped && result.reason === AI_CONSENT_REASON) {
    markNeedsAi(item.id);
    return null;
  }
  if (!result.created && !result.skipped) return markRetry(item.id, Date.now(), runFrom).retryInMs;
  if (result.created && !(await isSaved(result))) {
    console.log(TAG, `\u{2502}  Not saved to Supabase yet, will retry id=${item.id}`);
    return markRetry(item.id, Date.now(), runFrom).retryInMs;
  }

  if (result.created) markDone(item.id);
  else markError(item.id);
  if (item.type === 'notification' && !item.spanSent) {
    reportCaptureSpan(
      captureSpan({
        receivedAt: item.notification.receivedAt,
        packageName: item.notification.packageName,
        outcome: captureOutcome(result),
        ranIn: runFrom,
        settledAt: Date.now(),
        attemptStartedAt: attempt.startedAt,
        aiReadMs: attempt.aiReadMs,
      }),
    );
  }
  if (item.type === 'notification') {
    // A paired alert already has its status: pairCapture wrote it.
    if (!result.paired) {
      markCaptureStatus(item.id, captureStatusAfterExtraction(result), result.transactionId);
    }
    if (result.created) {
      recordCapture(item.notification.packageName, item.notification.receivedAt);
    }
    if (result.proposalId && !result.transactionId) {
      await postReviewNotification(result.proposalId).catch((e) => {
        console.error(TAG, 'Review notification not posted:', e);
      });
    }
    // A paired alert's payment was already announced by the capture it folded into.
    if (result.transactionId && !result.paired) {
      await postAutoAddedNotification(result.transactionId).catch((e) => {
        console.error(TAG, 'Added automatically notification not posted:', e);
      });
    }
  }
  // Tonight's evening notification reads today's spending and what waits in Review.
  if (result.created) {
    await replanEvenings().catch((e) => {
      console.error(TAG, 'Evening notification not planned:', e);
    });
  }
  return null;
}

async function drain(): Promise<void> {
  resumeInterrupted({ includeHeld: !heldResumed });
  heldResumed = true;
  const consent = await currentAiConsent();
  releaseNeedsAi(new Set(AI_USES.filter((use) => aiUseAllowed(consent, use))));

  const pending = getPendingCount();
  if (pending === 0) return;
  clearRetryTimer();
  if (!(await ensureStoreSync())) {
    console.log(TAG, `Signed out, leaving ${pending} queued for the next sign-in`);
    return;
  }

  console.log(TAG, `\u{250C}\u{2500}\u{2500} Processing ${pending} queued`);
  let processedCount = 0;
  let retryInMs: number | null = null;
  const queueStart = Date.now();

  for (let item = peekPending(); item; item = peekPending()) {
    markProcessing(item.id);

    const preview =
      item.type === 'text'
        ? `"${item.text.slice(0, 40)}"`
        : item.type === 'notification'
          ? `[${item.notification.app}] "${item.notification.text.slice(0, 35)}"`
          : `image:${item.imageUri.slice(-25)}`;

    if (item.type === 'notification') {
      console.log(
        NOTIF_TAG,
        `Processing notification queue item id=${item.id} app=${item.notification.app}`,
      );
    }

    console.log(TAG, '\u{2502}');
    console.log(TAG, `\u{251C}\u{2500}\u{2500} Item #${processedCount + 1}: ${item.type} ${preview}`);
    console.log(TAG, `\u{2502}  id: ${item.id}`);

    const itemStart = Date.now();
    const attempt: Attempt = { startedAt: itemStart };
    try {
      const result = await runExtraction(item, {
        trace: (event) => {
          console.log(TAG, formatTraceEvent(event));
          // The first answer from the AI client ends its read.
          if (event.stage === 'extractor' && attempt.aiReadMs === undefined) {
            attempt.aiReadMs = Date.now() - itemStart;
          }
        },
      });
      const elapsed = Date.now() - itemStart;
      retryInMs = await settle(item, result, attempt);

      if (result.created) {
        console.log(
          TAG,
          `\u{2502}  \u{2705} ${result.reason} (${elapsed}ms) id=${result.transactionId ?? result.proposalId ?? result.pairedInto?.[0] ?? '?'}`,
        );
        processedCount++;
      } else {
        console.log(TAG, `\u{2502}  \u{23ED} Not added (${elapsed}ms): ${result.reason}`);
      }
    } catch (e) {
      console.error(TAG, `\u{2502}  \u{274C} Error (${Date.now() - itemStart}ms):`, e);
      retryInMs = markRetry(item.id, Date.now(), runFrom).retryInMs;
    }

    // The backend is out. Everything else would only fail the same way.
    if (retryInMs !== null) break;
  }

  console.log(
    TAG,
    `\u{2514}\u{2500}\u{2500} ${processedCount} added in ${Date.now() - queueStart}ms`,
  );
  if (retryInMs !== null) scheduleRetry(retryInMs);
}

function clearRetryTimer() {
  if (retryTimer !== null) clearTimeout(retryTimer);
  retryTimer = null;
}

/** Only while this process lives. The next capture, app open and the periodic task cover the rest. */
function scheduleRetry(ms: number) {
  clearRetryTimer();
  console.log(TAG, `Backend unreachable, next try in ${ms}ms`);
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void processQueue();
  }, ms);
}

/** Keeps JS timers going while a run lasts, even once Moni goes to the background (index.js). */
function holdTimersForRun() {
  try {
    MoniAndroidApps.startQueueRunTask?.();
  } catch (e) {
    console.error(TAG, 'Run task not started:', e);
  }
}

/**
 * Works through the queue in this JS runtime, and resolves once it is empty or the backend is out
 * of reach. The headless task awaits it, so Android keeps the process up while a capture is read.
 * It tries right away, whatever the backoff says: every caller is a moment worth one more try.
 *
 * One run at a time: a call during a run joins it, and the run reads the queue once more before it
 * ends, so a capture queued as it finishes is not left behind. Never rejects.
 */
export function processQueue(ranIn: CaptureRanIn = currentRuntime()): Promise<void> {
  if (active) {
    again = true;
    return active;
  }
  runFrom = ranIn;
  const run = (async () => {
    try {
      do {
        again = false;
        await drain();
      } while (again);
    } catch (e) {
      console.error(TAG, 'Run failed:', e);
      reportError(e, 'queue_run');
    } finally {
      active = null;
    }
  })();
  active = run;
  holdTimersForRun();
  return run;
}

/** Resolves once the run in progress, if any, has ended. Starts none and asks for no extra pass. */
export function queueRunSettled(): Promise<void> {
  return active ?? Promise.resolve();
}

/** The Retry control: one capture, or everything that gave up. */
export function retryCaptures(id?: string): Promise<void> {
  requeueGaveUp(id);
  return processQueue();
}
