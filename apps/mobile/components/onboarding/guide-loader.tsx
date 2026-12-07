import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/lib/auth/auth-context';
import {
  clearGuide,
  guideReadFailed,
  loadGuide,
  markGuideStep,
  retryGuide,
  useGuide,
} from '@/lib/onboarding/guide-store';
import { paywallStop } from '@/lib/onboarding/paywall-stop';

/** How often a failed read is tried again while Moni stays open. */
const RETRY_MS = 15_000;

/**
 * Reads the guide's record for whoever signs in, tries again after a failed read, and records
 * `finished` once the last stop is passed.
 */
export function GuideLoader() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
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
    const timer = setInterval(() => {
      if (guideReadFailed()) retryGuide();
    }, RETRY_MS);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, [userId]);

  const finishing = guide.kind === 'finishing';
  useEffect(() => {
    if (finishing) void paywallStop().then(() => markGuideStep('finished'));
  }, [finishing]);

  return null;
}
