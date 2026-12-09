import { describe, expect, it } from 'vitest';
import { guideStart } from '@/lib/onboarding/guide-start';

const now = new Date('2026-12-08T10:00:00Z');
const at = { at: '2026-12-08T09:00:00Z', platform: 'web' };

describe('where the guide starts', () => {
  it('waits on the first read for an account made in the last day', () => {
    expect(guideStart({ onboarding: {}, created_at: '2026-12-08T09:59:00Z' }, now)).toEqual({ kind: 'new' });
  });

  it('is on, from the stored record, once signed_up is in it', () => {
    const onboarding = { signed_up: at, wallet_made: at };
    expect(guideStart({ onboarding, created_at: '2026-12-08T09:00:00Z' }, now)).toEqual({ kind: 'on', progress: onboarding });
  });

  it('is off for a finished account and for one older than onboarding', () => {
    const finished = { signed_up: at, finished: at };
    expect(guideStart({ onboarding: finished, created_at: '2026-12-08T09:00:00Z' }, now)).toEqual({ kind: 'off' });
    expect(guideStart({ onboarding: {}, created_at: '2026-10-01T09:00:00Z' }, now)).toEqual({ kind: 'off' });
    expect(guideStart(null, now)).toEqual({ kind: 'off' });
  });
});
