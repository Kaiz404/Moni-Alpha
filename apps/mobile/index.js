import { AppRegistry, Platform } from 'react-native';

if (process.env.EXPO_PUBLIC_E2E_NOW) {
  require('./lib/e2e/pinned-clock.core').pinClock(process.env.EXPO_PUBLIC_E2E_NOW);
}

if (Platform.OS === 'android') {
  // RNAndroidNotificationListenerHeadlessJsTaskService in modules/moni-android-apps starts it.
  const CAPTURE_TASK = 'RNAndroidNotificationListenerHeadlessJs';
  const ALL_NOTIFICATIONS_KEY = 'captured_notifications';
  const MAX_STORED = 50;

  // A log that cannot be read starts over, rather than failing every capture that follows.
  function readList(storage, key) {
    const existing = storage.getString(key);
    if (!existing) return [];
    try {
      const list = JSON.parse(existing);
      if (Array.isArray(list)) return list;
    } catch {}
    console.error('[NotifCapture] capture log unreadable, starting a new one');
    return [];
  }

  function appendToList(storage, key, item, max) {
    const list = readList(storage, key);
    list.unshift(item);
    storage.set(key, JSON.stringify(list.slice(0, max)));
  }

  // Everything loads here, when a notification arrives, so registering the task never waits on the
  // app's modules and a throw while they load reaches the catch below instead of the registration.
  const headlessNotificationListener = async ({ notification }) => {
    if (!notification) {
      console.log('[NotifCapture] empty payload — listener fired but no data');
      return;
    }

    try {
      const { createMMKV } = require('react-native-mmkv');
      const {
        passesNotificationTransactionPrefilter,
        withoutOneTimeCode,
      } = require('./lib/notifications/notification-filter.core');
      const { randomUUID } = require('expo-crypto');
      const {
        isPackageLinked,
        isLocationRecordedForPackage,
      } = require('./lib/notifications/linked-packages-cache.core');
      const { captureStatusAtIntake } = require('./lib/notifications/capture-status.core');
      const { recordHeard } = require('./lib/notifications/capture-health.core');
      const { enrichNotificationPackage } = require('./lib/notifications/notification-package.core');
      const { isRepeatedNotification } = require('./lib/notifications/notification-repeat.core');
      const { isOwnNotification } = require('./lib/notifications/review-notification.core');

      const notificationStorage = createMMKV({ id: 'moni-notifications' });
      const parsed = typeof notification === 'string' ? JSON.parse(notification) : notification;
      // Images stay out of the log and the queue, which every capture rewrites in full.
      const { icon: _icon, iconLarge: _iconLarge, image: _image, ...text } = parsed;
      const withPackage = withoutOneTimeCode(enrichNotificationPackage(text));
      if (isOwnNotification(withPackage.packageName)) return;
      const prefilterPassed = passesNotificationTransactionPrefilter(withPackage);
      const packageLinked = isPackageLinked(withPackage.packageName);
      const nowMs = Date.now();
      const repeated = isRepeatedNotification(
        readList(notificationStorage, ALL_NOTIFICATIONS_KEY),
        withPackage,
      );
      const queueEligible = prefilterPassed && packageLinked && !repeated;
      const enriched = {
        ...withPackage,
        // A UUID, because the proposal or transaction it becomes takes this id into Postgres.
        id: randomUUID(),
        receivedAt: new Date(nowMs).toISOString(),
        prefilterPassed,
        packageLinked,
        repeated,
        status: captureStatusAtIntake({ prefilterPassed, packageLinked, repeated }),
        // What the repeat check reads: only a queued copy makes a redelivery a repeat.
        queued: queueEligible,
      };

      // Queued before anything slow, so a process Android stops early still keeps the capture.
      if (queueEligible) {
        require('./lib/ai/processing-queue').enqueue({
          id: enriched.id,
          type: 'notification',
          notification: enriched,
          createdAt: enriched.receivedAt,
          status: 'pending',
          locationSnapshot: null,
        });
      }

      appendToList(notificationStorage, ALL_NOTIFICATIONS_KEY, enriched, MAX_STORED);
      recordHeard(notificationStorage, {
        packageName: enriched.packageName,
        linked: packageLinked,
        at: enriched.receivedAt,
      });
      console.log(
        '[NotifCapture] stored',
        enriched.packageName ?? enriched.app ?? 'unknown',
        queueEligible
          ? 'queued'
          : !prefilterPassed
            ? 'ignored'
            : !packageLinked
              ? 'unlinked'
              : 'repeat',
      );

      if (queueEligible) {
        try {
          if (isLocationRecordedForPackage(enriched.packageName)) {
            const { captureHeadlessLocationSnapshot } = require('./lib/location/location-snapshot');
            const locationSnapshot = await captureHeadlessLocationSnapshot();
            if (locationSnapshot) {
              require('./lib/ai/processing-queue').attachLocation(enriched.id, locationSnapshot);
            }
          } else {
            console.log('[NotifCapture] location skipped: off for', enriched.packageName);
          }
        } catch (e) {
          console.error('[NotifCapture] location skipped:', e?.message ?? e);
        }

        // Read here, in the listener's own task: Android keeps the process up while it runs, and
        // a new capture is also a moment to retry the ones still waiting.
        await require('./lib/ai/queue-processor').processQueue();
      }
    } catch (e) {
      console.error('[NotifCapture] failed to handle notification:', e?.message ?? e);
    }
  };

  // What the native listener kept when Android refused to start this task (CaptureHandoff.kt).
  async function handleKeptCaptures() {
    let kept = [];
    try {
      kept = require('./modules/moni-android-apps').default.drainCaptureInbox?.() ?? [];
    } catch (e) {
      console.error('[NotifCapture] kept captures not read:', e?.message ?? e);
    }
    for (const notification of kept) await headlessNotificationListener({ notification });
  }

  AppRegistry.registerHeadlessTask(CAPTURE_TASK, () => async (task) => {
    await headlessNotificationListener(task);
    await handleKeptCaptures();
  });
  void handleKeptCaptures();
  // HyperOS can leave the listener unbound after the process dies, until something asks again.
  try {
    require('./modules/moni-android-apps').default.requestListenerRebind?.();
  } catch (e) {
    console.error('[NotifCapture] listener rebind not asked:', e?.message ?? e);
  }

  try {
    const { defineQueueTask, registerQueueTask } = require('./lib/ai/queue-task');
    defineQueueTask(() => require('./lib/ai/queue-processor').processQueue());
    registerQueueTask().catch((e) => {
      console.error('[Queue] periodic task not registered:', e?.message ?? e);
    });
  } catch (e) {
    console.error('[Queue] periodic task not registered:', e?.message ?? e);
  }

  // Not mine and Approve on Moni's review notification, with the app in the background
  // or killed. The handler loads the store and review-actions only when a tap arrives.
  try {
    const TaskManager = require('expo-task-manager');
    const Notifications = require('expo-notifications');
    const { REVIEW_TASK } = require('./lib/notifications/review-notification.core');
    TaskManager.defineTask(REVIEW_TASK, (body) =>
      require('./lib/notifications/review-notification').handleReviewNotificationTask(body),
    );
    Notifications.registerTaskAsync(REVIEW_TASK).catch((e) => {
      console.error('[ReviewNotif] task not registered:', e?.message ?? e);
    });
  } catch (e) {
    console.error('[ReviewNotif] task not registered:', e?.message ?? e);
  }
}

// A require, not an import: imports are hoisted above the registration, and the router loads the
// whole app.
require('expo-router/entry');
