import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';

import {
  autoAddedTargetOf,
  ensureReviewNotificationPermission,
  handleReviewNotificationResponse,
  reviewProposalIdOf,
  showReviewNotificationsInForeground,
} from '@/lib/notifications/review-notification';
import { useGuideSettled } from '@/lib/onboarding/guide-store';

/**
 * A tap on the review notification's body opens the deck on that capture, including the tap
 * that launched the app. A tap on the Added automatically digest opens its transaction, or
 * Activity when it counts several. An action tap while Moni is open runs here; with Moni in the
 * background or killed it runs in the task index.js registers.
 */
export function ReviewNotificationTaps() {
  const response = Notifications.useLastNotificationResponse();
  const settled = useGuideSettled();

  useEffect(() => {
    showReviewNotificationsInForeground();
  }, []);

  useEffect(() => {
    if (settled) void ensureReviewNotificationPermission().catch(() => {});
  }, [settled]);

  useEffect(() => {
    if (!response) return;
    const added = autoAddedTargetOf(response);
    if (added) {
      Notifications.clearLastNotificationResponse();
      if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
        void handleReviewNotificationResponse(response);
      } else if (added.count === 1) {
        router.push({ pathname: '/transaction/[id]', params: { id: added.transactionId } });
      } else {
        router.dismissTo('/activity');
      }
      return;
    }
    const proposalId = reviewProposalIdOf(response);
    if (!proposalId) return;
    Notifications.clearLastNotificationResponse();
    if (response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
      router.push({ pathname: '/review', params: { id: proposalId } });
    } else {
      void handleReviewNotificationResponse(response);
    }
  }, [response]);

  return null;
}
