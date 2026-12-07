import { useEffect } from 'react';

import { useAuth } from '@/lib/auth/auth-context';
import {
  clearGuide,
  loadGuide,
  markGuideStep,
  useGuide,
} from '@/lib/onboarding/guide-store';
import { paywallStop } from '@/lib/onboarding/paywall-stop';

/** Reads the guide's record for whoever signs in, and records `finished` once the last stop is passed. */
export function GuideLoader() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const createdAt = user?.created_at ?? null;
  const guide = useGuide();

  useEffect(() => {
    if (!userId) {
      clearGuide();
      return;
    }
    void loadGuide({ id: userId, created_at: createdAt });
  }, [userId, createdAt]);

  const finishing = guide.kind === 'finishing';
  useEffect(() => {
    if (finishing)
      void paywallStop().then(() => markGuideStep('finished'));
  }, [finishing]);

  return null;
}
