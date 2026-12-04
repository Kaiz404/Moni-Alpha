package com.lesimoes.androidnotificationlistener

import android.content.Intent
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

/**
 * The task reads the alert before it ends (index.js), and the service holds a wake lock until then.
 * Two minutes cover one read: the backend call's 100 s limit (@repo/ai) and the 10 s wait for
 * Supabase (headless-sync.ts). At the timeout the service stops and lets the wake lock go; JS goes
 * on only while Android keeps the process, and what it leaves `processing` the next capture, app
 * open, or the periodic task puts back and reads.
 */
class RNAndroidNotificationListenerHeadlessJsTaskService : HeadlessJsTaskService() {
  override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig? {
    val extras = intent?.extras ?: return null
    return HeadlessJsTaskConfig(CaptureHandoff.TASK, Arguments.fromBundle(extras), 120_000, true)
  }
}
