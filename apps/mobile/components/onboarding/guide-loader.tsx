import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useUserId } from '@/lib/auth/use-user-id';
import {
  clearGuide,
  guideReadFailed,
  loadGuide,
  markGuideStep,
  retryGuide,
  useGuide,
} from '@/lib/onboarding/guide-store';
import { paywallStop } from '@/lib/onboarding/paywall-stop';
import { RETRY_START_MS, retryDelay } from '@/lib/onboarding/retry-delay';

/**
 * Reads the guide's record for whoever signs in, tries again after a failed read (15 s, then doubling to
 * 5 min while it keeps failing, and at once when Moni comes to the front), and records
 * `finished` once the last stop is passed.
 */
export function GuideLoader() {
  const userId = useUserId();
  const guide = useGuide();

  useEffect(() => {
    if (!userId) {
      clearGuide();
      return;
    }
    void loadGuide(userId);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') retryGuide();
    });
    let failures = 0;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      if (guideReadFailed()) {
        retryGuide();
        failures += 1;
        timer = setTimeout(tick, retryDelay(failures, Math.random()));
      } else {
        failures = 0;
        timer = setTimeout(tick, RETRY_START_MS);
      }
    };
    timer = setTimeout(tick, RETRY_START_MS);
    return () => {
      subscription.remove();
      clearTimeout(timer);
    };
  }, [userId]);

  const finishing = guide.kind === 'finishing';
  useEffect(() => {
    if (finishing) void paywallStop().then(() => markGuideStep('finished'));
  }, [finishing]);

  return null;
}
