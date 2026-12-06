import { AppRegistry, Platform } from 'react-native';

// Before any task registers, so a throw in the headless capture task reaches Sentry too. Without a DSN
// in the build it loads no SDK and the rest runs as before. Reporting never stops capture registering.
let reportError = () => {};
try {
  const sentry = require('./lib/observability/sentry');
  sentry.initSentry();
  reportError = sentry.reportError;
} catch (e) {
  console.error('[Sentry] not started:', e?.message ?? e);
}

if (process.env.EXPO_PUBLIC_E2E_NOW) {
  require('./lib/e2e/pinned-clock.core').pinClock(process.env.EXPO_PUBLIC_E2E_NOW);
}

if (Platform.OS === 'android') {
  // RNAndroidNotificationListenerHeadlessJsTaskService in modules/moni-android-apps starts it.
  const CAPTURE_TASK = 'RNAndroidNotificationListenerHeadlessJs';
  // MoniAndroidAppsModule.kt starts it.
  const QUEUE_RUN_TASK = 'MoniQueueRun';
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

  // Logs one notification and, when it is a capture, queues it. Synchronous, so every capture of a
  // batch is in MMKV before anything awaits. Returns the queued capture, null when it isn't one, or
  // INTAKE_FAILED when logging or queueing threw, so a kept payload stays in the inbox. Everything loads
  // here, when a notification arrives, so registering the task never waits on the app's modules and
  // a throw while they load reaches the catch below instead of the registration.
  const INTAKE_FAILED = Symbol('intake failed');

  function intake(notification) {
    if (!notification) {
      console.log('[NotifCapture] empty payload — listener fired but no data');
      return null;
    }

    try {
      const { createMMKV } = require('react-native-mmkv');
      const {
        passesNotificationTransactionPrefilter,
        withoutOneTimeCode,
      } = require('./lib/notifications/notification-filter.core');
      const { randomUUID } = require('expo-crypto');
      const { isPackageLinked } = require('./lib/notifications/linked-packages-cache.core');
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
      if (isOwnNotification(withPackage.packageName)) return null;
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

      if (queueEligible) {
        require('./lib/ai/processing-queue').enqueue({
          id: enriched.id,
          type: 'notification',
          notification: enriched,
          createdAt: enriched.receivedAt,
          status: 'pending',
          locationSnapshot: null,
        }, 'headless');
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

      return queueEligible ? { id: enriched.id, packageName: enriched.packageName } : null;
    } catch (e) {
      console.error('[NotifCapture] failed to handle notification:', e?.message ?? e);
      reportError(e, 'capture_intake');
      return INTAKE_FAILED;
    }
  }

  // What the native listener kept when Android refused to start the task (CaptureHandoff.kt). The
  // inbox lets a payload go only once it is queued; a payload taken twice is a repeat in the log.
  function intakeKept() {
    const native = require('./modules/moni-android-apps').default;
    let kept = [];
    try {
      kept = native.peekCaptureInbox?.() ?? [];
    } catch (e) {
      console.error('[NotifCapture] kept captures not read:', e?.message ?? e);
      reportError(e, 'capture_inbox_read');
    }
    const results = kept.map(intake);
    const queued = results.filter((r) => r && r !== INTAKE_FAILED);
    const taken = kept.filter((_, i) => results[i] !== INTAKE_FAILED);
    if (taken.length) {
      try {
        native.ackCaptureInbox?.(taken);
      } catch (e) {
        console.error('[NotifCapture] kept captures not cleared:', e?.message ?? e);
        reportError(e, 'capture_inbox_ack');
      }
    }
    return queued;
  }

  async function attachLocation({ id, packageName }) {
    try {
      const { isLocationRecordedForPackage } = require('./lib/notifications/linked-packages-cache.core');
      if (!isLocationRecordedForPackage(packageName)) {
        console.log('[NotifCapture] location skipped: off for', packageName);
        return;
      }
      const { captureHeadlessLocationSnapshot } = require('./lib/location/location-snapshot');
      const locationSnapshot = await captureHeadlessLocationSnapshot();
      if (locationSnapshot) require('./lib/ai/processing-queue').attachLocation(id, locationSnapshot);
    } catch (e) {
      console.error('[NotifCapture] location skipped:', e?.message ?? e);
      reportError(e, 'capture_location');
    }
  }

  // Read here, in the listener's own task: Android keeps the process up while it runs, and a new
  // capture is also a moment to retry the ones still waiting. Every capture is already queued, so
  // a process stopped during the read loses none of them.
  async function readCaptures(queued) {
    if (!queued.length) return;
    for (const capture of queued) await attachLocation(capture);
    await require('./lib/ai/queue-processor').processQueue('headless');
  }

  AppRegistry.registerHeadlessTask(CAPTURE_TASK, () => async ({ notification }) => {
    const fresh = intake(notification);
    await readCaptures([...(fresh && fresh !== INTAKE_FAILED ? [fresh] : []), ...intakeKept()]);
  });
  // A queue run the app starts: it lasts as long as the run, so JS timers keep going in the
  // background (startQueueRunTask in modules/moni-android-apps).
  AppRegistry.registerHeadlessTask(QUEUE_RUN_TASK, () => () =>
    require('./lib/ai/queue-processor').queueRunSettled(),
  );
  void readCaptures(intakeKept());
  // HyperOS can leave the listener unbound after the process dies, until something asks again.
  try {
    require('./modules/moni-android-apps').default.requestListenerRebind?.();
  } catch (e) {
    console.error('[NotifCapture] listener rebind not asked:', e?.message ?? e);
    reportError(e, 'listener_rebind');
  }

  try {
    const { defineQueueTask, registerQueueTask } = require('./lib/ai/queue-task');
    defineQueueTask(() => require('./lib/ai/queue-processor').processQueue('headless'));
    registerQueueTask().catch((e) => {
      console.error('[Queue] periodic task not registered:', e?.message ?? e);
      reportError(e, 'queue_task_register');
    });
  } catch (e) {
    console.error('[Queue] periodic task not registered:', e?.message ?? e);
    reportError(e, 'queue_task_register');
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
      reportError(e, 'review_task_register');
    });
  } catch (e) {
    console.error('[ReviewNotif] task not registered:', e?.message ?? e);
    reportError(e, 'review_task_register');
  }
}

// A require, not an import: imports are hoisted above the registration, and the router loads the
// whole app.
require('expo-router/entry');
