import { canonicalNotificationPackage } from '@/lib/notifications/notification-package-aliases';

/** Where the queue run that settled an alert started (#205). */
export type CaptureRanIn = 'headless' | 'app' | 'evening_reply';

let appMounted = false;

/**
 * The root layout calls it once it draws. index.js runs in every JS runtime, the app's and one
 * Android starts only for a headless task, so a drawn screen is what tells them apart.
 */
export function markAppMounted(): () => void {
  appMounted = true;
  // The activity can close while the process lives on; work after that runs with no screen.
  return () => {
    appMounted = false;
  };
}

/** Where work runs when its caller names no trigger: a runtime that never drew a screen is headless. */
export function currentRuntime(): CaptureRanIn {
  return appMounted ? 'app' : 'headless';
}

/**
 * Why an alert that entered the queue never became a row. The AI's own reason is free text that can
 * quote the alert, so only these fixed names leave the phone.
 */
export type CaptureFailure =
  | 'gave_up'
  | 'prefilter'
  | 'no_wallet'
  | 'redelivered'
  | 'empty'
  | 'one_time_code'
  | 'no_amount'
  | 'not_a_transaction'
  | 'other';

export type CaptureOutcome =
  | 'added'
  | 'auto_added'
  | 'same_payment'
  | 'waiting_for_review'
  | `failed:${CaptureFailure}`;

const FAILURE_BY_REASON: Record<string, CaptureFailure> = {
  'Failed deterministic prefilter': 'prefilter',
  'No wallet linked to notification app': 'no_wallet',
  'Redelivered notification': 'redelivered',
  'Empty notification': 'empty',
  'One-time code, not a transaction': 'one_time_code',
  'Notification classified as transaction but no amount extracted': 'no_amount',
  'Not a financial transaction': 'not_a_transaction',
};

/** What a final attempt did, from the processor's result. */
export function captureOutcome(result: {
  created: boolean;
  reason: string;
  proposalId?: string;
  transactionId?: string;
  paired?: boolean;
}): CaptureOutcome {
  if (!result.created) return `failed:${FAILURE_BY_REASON[result.reason] ?? 'other'}`;
  if (result.paired) return 'same_payment';
  if (result.transactionId) return 'auto_added';
  if (result.proposalId) return 'waiting_for_review';
  return 'added';
}

export type CaptureSpan = {
  startMs: number;
  endMs: number;
  attributes: {
    outcome: CaptureOutcome;
    bank_package: string;
    ran_in: CaptureRanIn;
    total_ms: number;
    queue_wait_ms?: number;
    ai_read_ms?: number;
  };
};

/**
 * The one span an alert that entered the queue sends: from the alert to its outcome. Nothing of the
 * alert's text, amount or merchant is in it.
 */
export function captureSpan(input: {
  receivedAt: string;
  packageName: string;
  outcome: CaptureOutcome;
  ranIn: CaptureRanIn;
  settledAt: number;
  /** When the final attempt started; a gave-up alert never had one. */
  attemptStartedAt?: number;
  aiReadMs?: number;
}): CaptureSpan {
  const received = Date.parse(input.receivedAt);
  const startMs = Number.isFinite(received) ? Math.min(received, input.settledAt) : input.settledAt;
  return {
    startMs,
    endMs: input.settledAt,
    attributes: {
      outcome: input.outcome,
      bank_package: canonicalNotificationPackage(input.packageName),
      ran_in: input.ranIn,
      total_ms: input.settledAt - startMs,
      ...(input.attemptStartedAt !== undefined
        ? { queue_wait_ms: Math.max(0, input.attemptStartedAt - startMs) }
        : {}),
      ...(input.aiReadMs !== undefined ? { ai_read_ms: input.aiReadMs } : {}),
    },
  };
}
