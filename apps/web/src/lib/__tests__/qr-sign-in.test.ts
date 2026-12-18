import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { countdown, nextPollDelay, qrReducer, signInLink, startPollLoop, type QrState } from '../qr-sign-in';

const T0 = Date.parse('2026-11-19T10:00:00.000Z');

const showing: QrState = qrReducer(
  { kind: 'starting' },
  {
    type: 'started',
    start: {
      requestId: '6f1c2a4e-8b3d-4c5f-9a7e-1d2b3c4d5e6f',
      pollSecret: 'secret',
      code: 'code-1',
      codeExpiresAt: '2026-11-19T10:01:00.000Z',
      expiresAt: '2026-11-19T10:10:00.000Z',
    },
  },
);

describe('qrReducer', () => {
  it('shows the started code until its expiry', () => {
    expect(showing).toEqual({
      kind: 'showing',
      pollSecret: 'secret',
      code: 'code-1',
      codeExpiresAt: T0 + 60_000,
      expiresAt: T0 + 600_000,
    });
  });

  it('swaps in the rotated code a poll returns', () => {
    const rotated = qrReducer(showing, {
      type: 'polled',
      poll: { status: 'waiting', code: 'code-2', codeExpiresAt: '2026-11-19T10:02:00.000Z' },
    });
    expect(rotated).toEqual({ ...showing, code: 'code-2', codeExpiresAt: T0 + 120_000 });
  });

  it('ends on approved with the token hash, or expired', () => {
    expect(qrReducer(showing, { type: 'polled', poll: { status: 'approved', tokenHash: 'hash' } })).toEqual({
      kind: 'approved',
      tokenHash: 'hash',
    });
    expect(qrReducer(showing, { type: 'polled', poll: { status: 'expired' } })).toEqual({ kind: 'expired' });
  });

  it('ignores a late poll once the request ended', () => {
    expect(qrReducer({ kind: 'expired' }, { type: 'polled', poll: { status: 'approved', tokenHash: 'h' } })).toEqual({
      kind: 'expired',
    });
  });
});

describe('nextPollDelay', () => {
  it.each([
    [T0, 3000],
    [T0 + 58_000, 2000],
    [T0 + 59_900, 100],
    [T0 + 61_000, 0],
  ])('at %i polls after %i ms', (now, delay) => {
    expect(nextPollDelay(showing, now)).toBe(delay);
  });

  it('stops polling outside the showing state', () => {
    expect(nextPollDelay({ kind: 'starting' }, T0)).toBeNull();
    expect(nextPollDelay({ kind: 'approved', tokenHash: 'h' }, T0)).toBeNull();
  });
});

describe('countdown', () => {
  it.each([
    [T0, '1:00'],
    [T0 + 18_000, '0:42'],
    [T0 + 18_400, '0:42'],
    [T0 + 59_999, '0:01'],
    [T0 + 75_000, '0:00'],
  ])('at %i reads %s', (now, text) => {
    expect(countdown(T0 + 60_000, now)).toBe(text);
  });
});

describe('signInLink', () => {
  it('holds the code for the phone scanner', () => {
    expect(signInLink('a-b_c', 'moni')).toBe('moni://sign-in?code=a-b_c');
    expect(signInLink('a+b', 'moni-e2e')).toBe('moni-e2e://sign-in?code=a%2Bb');
  });
});

describe('startPollLoop', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function tab() {
    const listeners = new Set<() => void>();
    const page = {
      visibilityState: 'visible' as DocumentVisibilityState,
      addEventListener: (_: 'visibilitychange', fn: () => void) => void listeners.add(fn),
      removeEventListener: (_: 'visibilitychange', fn: () => void) => void listeners.delete(fn),
    };
    const show = (state: DocumentVisibilityState) => {
      page.visibilityState = state;
      listeners.forEach((fn) => fn());
    };
    return { page, show, listeners };
  }

  it('polls every few seconds while the tab shows', async () => {
    const { page } = tab();
    const poll = vi.fn(async () => {});
    startPollLoop({ next: () => 3000, poll, page });
    await vi.advanceTimersByTimeAsync(9000);
    expect(poll).toHaveBeenCalledTimes(3);
  });

  it('sends nothing while the tab is hidden and polls at once when it shows again', async () => {
    const { page, show } = tab();
    const poll = vi.fn(async () => {});
    startPollLoop({ next: () => 3000, poll, page });
    await vi.advanceTimersByTimeAsync(3000);
    expect(poll).toHaveBeenCalledTimes(1);
    show('hidden');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(poll).toHaveBeenCalledTimes(1);
    show('visible');
    await vi.advanceTimersByTimeAsync(0);
    expect(poll).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(3000);
    expect(poll).toHaveBeenCalledTimes(3);
  });

  it('does not schedule again when a poll answers in a hidden tab', async () => {
    const { page, show } = tab();
    let answer: () => void = () => {};
    const poll = vi.fn(() => new Promise<void>((resolve) => (answer = resolve)));
    startPollLoop({ next: () => 3000, poll, page });
    await vi.advanceTimersByTimeAsync(3000);
    show('hidden');
    answer();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(poll).toHaveBeenCalledTimes(1);
  });

  it('stops for good, and when the state ends it', async () => {
    const { page, listeners } = tab();
    const poll = vi.fn(async () => {});
    const stop = startPollLoop({ next: () => 3000, poll, page });
    stop();
    await vi.advanceTimersByTimeAsync(9000);
    expect(poll).not.toHaveBeenCalled();
    expect(listeners.size).toBe(0);
    const ended = startPollLoop({ next: () => null, poll, page });
    await vi.advanceTimersByTimeAsync(9000);
    expect(poll).not.toHaveBeenCalled();
    ended();
  });
});
