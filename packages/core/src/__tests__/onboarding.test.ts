import { onboardingProgressSchema } from '@repo/types';
import { describe, expect, it } from 'vitest';

import { onboardingResumePoint } from '../onboarding';

const at = (time: string) => ({ at: `2026-12-06T${time}:00+00:00`, platform: 'android' as const });

describe('where onboarding picks up', () => {
  it('is nowhere for an account onboarding never saw', () => {
    expect(onboardingResumePoint({})).toBe(null);
  });

  it('is the furthest step in the flow, not the newest stamp', () => {
    const progress = {
      signed_up: at('09:00'),
      wallet_made: at('09:02'),
      alerts: { ...at('09:05'), outcome: 'skipped' as const },
      first_entry: at('09:30'),
    };
    expect(onboardingResumePoint(progress)).toBe('alerts');
  });

  it('reads the stored record as the server returns it', () => {
    const stored = onboardingProgressSchema.parse({
      signed_up: { at: '2026-11-19T05:42:30.646376+00:00', platform: 'web' },
      alerts: { at: '2026-12-06T09:10:51.999041+00:00', platform: 'android', outcome: 'done' },
    });
    expect(stored).toEqual({
      signed_up: { at: '2026-11-19T05:42:30.646376+00:00', platform: 'web' },
      alerts: { at: '2026-12-06T09:10:51.999041+00:00', platform: 'android', outcome: 'done' },
    });
    expect(onboardingResumePoint(stored)).toBe('alerts');
  });

  it('skips a step a newer build added and an entry it cannot read', () => {
    const stored = onboardingProgressSchema.parse({
      signed_up: { at: '2026-12-06T09:00:00+00:00', platform: 'web' },
      wallet_made: { at: '2026-12-06T09:02:00+00:00', platform: 'web' },
      tour_home: { at: '2026-12-06T09:03:00+00:00', platform: 'web' },
      battery: { at: '2026-12-06T09:04:00+00:00', platform: 'android' },
    });
    expect(stored).toEqual({
      signed_up: { at: '2026-12-06T09:00:00+00:00', platform: 'web' },
      wallet_made: { at: '2026-12-06T09:02:00+00:00', platform: 'web' },
    });
    expect(onboardingResumePoint(stored)).toBe('wallet_made');
  });
});
