import { captureOutcome, captureSpan, currentRuntime, markAppMounted } from '../capture-span';

describe('the outcome a settled alert reports', () => {
  it.each([
    [{ created: true, reason: 'Same payment', paired: true }, 'same_payment'],
    [
      { created: true, reason: 'Added automatically (routine)', transactionId: 't1' },
      'auto_added',
    ],
    [{ created: true, reason: 'Created from notification', proposalId: 'p1' }, 'waiting_for_review'],
    [{ created: true, reason: 'Already processed' }, 'added'],
    [{ created: false, reason: 'No wallet linked to notification app' }, 'failed:no_wallet'],
    [{ created: false, reason: 'Failed deterministic prefilter' }, 'failed:prefilter'],
    [{ created: false, reason: 'One-time code, not a transaction' }, 'failed:one_time_code'],
  ])('%j reports %s', (result, outcome) => {
    expect(captureOutcome(result)).toBe(outcome);
  });

  it("never sends the AI's own reason, which can quote the alert", () => {
    expect(
      captureOutcome({ created: false, reason: 'Promo for RM50 cashback at KEDAI ABC, not a payment' }),
    ).toBe('failed:other');
  });
});

describe('the capture span', () => {
  const RECEIVED = '2026-11-01T02:00:00.000Z';
  const RECEIVED_MS = Date.parse(RECEIVED);

  it('runs from the alert to its outcome, with the queue wait and the AI read', () => {
    expect(
      captureSpan({
        receivedAt: RECEIVED,
        packageName: 'com.publicbank.pbbmobile',
        outcome: 'auto_added',
        ranIn: 'headless',
        attemptStartedAt: RECEIVED_MS + 400,
        aiReadMs: 1_800,
        settledAt: RECEIVED_MS + 2_500,
      }),
    ).toEqual({
      startMs: RECEIVED_MS,
      endMs: RECEIVED_MS + 2_500,
      attributes: {
        outcome: 'auto_added',
        bank_package: 'com.pbb.mypb',
        ran_in: 'headless',
        total_ms: 2_500,
        queue_wait_ms: 400,
        ai_read_ms: 1_800,
      },
    });
  });

  it('carries no attempt timings for an alert that gave up without one', () => {
    expect(
      captureSpan({
        receivedAt: RECEIVED,
        packageName: 'com.maybank2u.life',
        outcome: 'failed:gave_up',
        ranIn: 'app',
        settledAt: RECEIVED_MS + 7 * 86_400_000,
      }).attributes,
    ).toEqual({
      outcome: 'failed:gave_up',
      bank_package: 'com.maybank2u.life',
      ran_in: 'app',
      total_ms: 604_800_000,
    });
  });

  it('starts at the outcome when the alert time is unreadable or ahead of the clock', () => {
    const settledAt = RECEIVED_MS;
    const ahead = captureSpan({
      receivedAt: '2026-11-01T03:00:00.000Z',
      packageName: 'com.maybank2u.life',
      outcome: 'waiting_for_review',
      ranIn: 'app',
      attemptStartedAt: settledAt - 10,
      settledAt,
    });
    expect([ahead.startMs, ahead.attributes.total_ms, ahead.attributes.queue_wait_ms]).toEqual([
      settledAt,
      0,
      0,
    ]);
    const unreadable = captureSpan({
      receivedAt: 'not a date',
      packageName: 'com.maybank2u.life',
      outcome: 'waiting_for_review',
      ranIn: 'app',
      settledAt,
    });
    expect([unreadable.startMs, unreadable.attributes.total_ms]).toEqual([settledAt, 0]);
  });
});

describe('where unnamed work runs', () => {
  it('is the app while its screen is up, and headless before it draws and after it closes', () => {
    expect(currentRuntime()).toBe('headless');
    const unmount = markAppMounted();
    expect(currentRuntime()).toBe('app');
    unmount();
    expect(currentRuntime()).toBe('headless');
  });
});
