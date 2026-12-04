package com.lesimoes.androidnotificationlistener

import android.content.Intent
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

/**
 * The task reads the alert before it ends (index.js), and the service holds a wake lock until then.
 * A minute covers one read on a slow network; a longer backlog carries on past it or waits for the
 * next capture, app open, or the periodic task.
 */
class RNAndroidNotificationListenerHeadlessJsTaskService : HeadlessJsTaskService() {
  override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig? {
    val extras = intent?.extras ?: return null
    return HeadlessJsTaskConfig(CaptureHandoff.TASK, Arguments.fromBundle(extras), 60_000, true)
  }
}
