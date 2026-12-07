import { describe, expect, it } from 'vitest';

import { guideAt, type GuideFacts } from '../onboarding';

const at = { at: '2026-12-08T09:00:00+00:00', platform: 'android' as const };
const NEW: GuideFacts = { hasWallet: false, hasEntry: false, readsAlerts: true };

describe('where the guide stands', () => {
  it('starts at making a wallet once the server stored signed_up', () => {
    expect(guideAt({ signed_up: at }, NEW)).toEqual({ kind: 'step', step: 'wallet_made' });
  });

  it('stays off without a stored signed_up, whatever the phone holds or its clock says', () => {
    expect(guideAt({}, NEW)).toEqual({ kind: 'off' });
    expect(guideAt({}, { ...NEW, hasWallet: true, hasEntry: true })).toEqual({ kind: 'off' });
  });

  it('carries on for an account past its first day that signed up through onboarding', () => {
    expect(guideAt({ signed_up: at, wallet_made: at }, NEW)).toEqual({ kind: 'step', step: 'first_entry' });
  });

  it('moves on as soon as the wallet and the entry are on the phone', () => {
    expect(guideAt({ signed_up: at }, { ...NEW, hasWallet: true })).toEqual({ kind: 'step', step: 'first_entry' });
    expect(guideAt({ signed_up: at }, { ...NEW, hasWallet: true, hasEntry: true })).toEqual({
      kind: 'step',
      step: 'alerts',
    });
  });

  it('asks about the battery only after alerts were turned on', () => {
    const base = { signed_up: at, wallet_made: at, first_entry: at };
    expect(guideAt({ ...base, alerts: { ...at, outcome: 'done' } }, NEW)).toEqual({ kind: 'step', step: 'battery' });
    expect(guideAt({ ...base, alerts: { ...at, outcome: 'skipped' } }, NEW)).toEqual({
      kind: 'step',
      step: 'tour_activity',
    });
  });

  it('skips alerts and battery where Moni reads no alerts', () => {
    expect(guideAt({ signed_up: at, wallet_made: at, first_entry: at }, { ...NEW, readsAlerts: false })).toEqual({
      kind: 'step',
      step: 'tour_activity',
    });
  });

  it('walks the tour stops in order', () => {
    const done = { signed_up: at, wallet_made: at, first_entry: at, alerts: { ...at, outcome: 'done' as const }, battery: { ...at, outcome: 'skipped' as const } };
    expect(guideAt(done, NEW)).toEqual({ kind: 'step', step: 'tour_activity' });
    expect(guideAt({ ...done, tour_activity: at }, NEW)).toEqual({ kind: 'step', step: 'tour_budget' });
    expect(guideAt({ ...done, tour_activity: at, tour_budget: at }, NEW)).toEqual({ kind: 'step', step: 'tour_debts' });
    expect(guideAt({ ...done, tour_activity: at, tour_budget: at, tour_debts: at }, NEW)).toEqual({
      kind: 'step',
      step: 'tour_ask_moni',
    });
  });

  it('is finishing once the last stop is passed, and off once finished is stored', () => {
    const toured = { signed_up: at, tour_ask_moni: at };
    expect(guideAt(toured, NEW)).toEqual({ kind: 'finishing' });
    expect(guideAt({ ...toured, finished: at }, NEW)).toEqual({ kind: 'off' });
  });

  it('resumes from the furthest step, so a late wallet record never sends it back', () => {
    expect(guideAt({ signed_up: at, tour_budget: at }, NEW)).toEqual({ kind: 'step', step: 'tour_debts' });
  });
});
