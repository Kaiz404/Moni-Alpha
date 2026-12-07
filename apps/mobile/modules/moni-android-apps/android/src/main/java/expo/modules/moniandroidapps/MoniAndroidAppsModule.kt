package expo.modules.moniandroidapps

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.media.AudioManager
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.view.WindowManager
import android.util.Base64
import android.util.Log
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext
import com.lesimoes.androidnotificationlistener.CaptureHandoff
import com.lesimoes.androidnotificationlistener.RNAndroidNotificationListener

class MoniAndroidAppsModule : Module() {
  private val reactContext
    get() = requireNotNull(appContext.reactContext)

  override fun definition() = ModuleDefinition {
    Name("MoniAndroidApps")

    AsyncFunction("getInstalledAppsAsync") { packageNames: List<String> ->
      getInstalledApps(packageNames)
    }

    AsyncFunction("getAppInfoAsync") { packageName: String ->
      getAppInfo(packageName.trim())
    }

    // Every Expo async function shares one thread, and this one draws an icon per app.
    AsyncFunction("listLaunchableAppsAsync") Coroutine { ->
      withContext(Dispatchers.Default) { listLaunchableApps() }
    }

    // Pan moves the whole window, header included, so a page that lifts its own composer turns it off.
    AsyncFunction("setKeyboardPansWindowAsync") { pans: Boolean ->
      val activity = appContext.currentActivity
      activity?.runOnUiThread {
        activity.window.setSoftInputMode(
          if (pans) WindowManager.LayoutParams.SOFT_INPUT_ADJUST_PAN
          else WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE,
        )
      }
      Unit
    }

    AsyncFunction("isIgnoringBatteryOptimizationsAsync") {
      val power = reactContext.getSystemService(Context.POWER_SERVICE) as PowerManager
      power.isIgnoringBatteryOptimizations(reactContext.packageName)
    }

    // Moni's own App info, where App battery usage (or HyperOS's Battery saver) is one tap away.
    // The full battery list is the fallback, where the user has to find Moni among every app.
    AsyncFunction("openBatterySettingsAsync") {
      open(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, packageUri())) ||
        open(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
    }

    // MIUI and HyperOS keep Autostart in their own security app, with no public API to read it.
    // A version can rename the page or refuse outside callers, so the caller is told what opened.
    AsyncFunction("openAutostartSettingsAsync") {
      val autostart =
        Intent().setClassName(
          "com.miui.securitycenter",
          "com.miui.permcenter.autostart.AutoStartManagementActivity",
        )
      when {
        open(autostart) -> "autostart"
        open(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, packageUri())) -> "app_details"
        else -> "none"
      }
    }

    // The notification listener (com.lesimoes.androidnotificationlistener) that feeds capture.
    AsyncFunction("getListenerPermissionAsync") {
      if (RNAndroidNotificationListener.isAccessGranted(reactContext)) "authorized" else "denied"
    }

    Function("getRingerMode") {
      val audio = reactContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager
      when (audio.ringerMode) {
        AudioManager.RINGER_MODE_SILENT -> "silent"
        AudioManager.RINGER_MODE_VIBRATE -> "vibrate"
        else -> "normal"
      }
    }

    Function("getListenerState") {
      RNAndroidNotificationListener.state(reactContext)
    }

    Function("requestListenerRebind") {
      RNAndroidNotificationListener.rebind(reactContext)
    }

    // Android 11 and later open Moni's own switch; older phones, and builds that refuse it, get the list.
    Function("openListenerSettings") {
      val ownSwitch =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.R &&
          open(
            Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS).putExtra(
              Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME,
              ComponentName(reactContext, RNAndroidNotificationListener::class.java).flattenToString(),
            ),
          )
      ownSwitch || open(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
    }

    Function("peekCaptureInbox") {
      CaptureHandoff.peek(reactContext)
    }

    Function("ackCaptureInbox") { payloads: List<String> ->
      CaptureHandoff.ack(reactContext, payloads)
    }

    // React Native pauses JS timers once the app is in the background and no headless task runs,
    // which would stall a queue run the user started and then left. The task index.js registers
    // under this name lasts as long as the run, so the timers keep going until it ends.
    Function("startQueueRunTask") {
      val context = reactContext as? ReactContext ?: return@Function false
      UiThreadUtil.runOnUiThread {
        try {
          HeadlessJsTaskContext.getInstance(context)
            .startTask(HeadlessJsTaskConfig(QUEUE_RUN_TASK, Arguments.createMap(), QUEUE_RUN_TIMEOUT_MS, true))
        } catch (error: Exception) {
          Log.w(TAG, "Queue run task not started", error)
        }
      }
      true
    }
  }

  private fun packageUri(): Uri = Uri.parse("package:${reactContext.packageName}")

  // NEW_TASK alone brings back a settings task as the user left it, such as HyperOS's App info
  // still on Battery details, and Back then walks every page Moni opened before. CLEAR_TASK starts
  // the task afresh with only the page asked for, so one Back returns to Moni.
  private fun open(intent: Intent): Boolean {
    return try {
      reactContext.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK))
      true
    } catch (error: Exception) {
      Log.w(TAG, "Could not open ${intent.action ?: intent.component}", error)
      false
    }
  }

  /** A build whose manifest lacks the launcher query sees only the packages it names. */
  private fun getInstalledApps(packageNames: List<String>): List<Map<String, Any?>> {
    val apps = packageNames
      .asSequence()
      .map { it.trim() }
      .filter { it.isNotEmpty() }
      .distinct()
      .mapNotNull { getAppInfo(it) }
      .sortedBy { (it["label"] as String).lowercase() }
      .toList()

    Log.d(TAG, "Returning ${apps.size} requested installed apps")
    return apps
  }

  /** Reaches every launchable app through the MAIN and LAUNCHER `<queries>` intent, with no QUERY_ALL_PACKAGES. */
  private fun listLaunchableApps(): List<Map<String, Any?>> {
    val pm = reactContext.packageManager
    val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
    val activities =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        pm.queryIntentActivities(launcher, PackageManager.ResolveInfoFlags.of(0L))
      } else {
        @Suppress("DEPRECATION")
        pm.queryIntentActivities(launcher, 0)
      }
    return activities
      .map { it.activityInfo.applicationInfo }
      .distinctBy { it.packageName }
      .mapNotNull { describe(it) }
      .sortedBy { (it["label"] as String).lowercase() }
  }

  private fun getAppInfo(packageName: String): Map<String, Any?>? {
    if (packageName.isEmpty()) return null
    return try {
      val pm = reactContext.packageManager
      val appInfo =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          pm.getApplicationInfo(packageName, PackageManager.ApplicationInfoFlags.of(0))
        } else {
          @Suppress("DEPRECATION")
          pm.getApplicationInfo(packageName, 0)
        }
      describe(appInfo)
    } catch (_: PackageManager.NameNotFoundException) {
      null
    } catch (error: Exception) {
      Log.w(TAG, "getAppInfo failed for $packageName", error)
      null
    }
  }

  private fun describe(appInfo: ApplicationInfo): Map<String, Any?>? {
    return try {
      val pm = reactContext.packageManager
      mapOf(
        "packageName" to appInfo.packageName,
        "label" to pm.getApplicationLabel(appInfo).toString().trim(),
        "iconUri" to drawableToDataUri(pm.getApplicationIcon(appInfo)),
      )
    } catch (error: Exception) {
      Log.w(TAG, "Could not describe ${appInfo.packageName}", error)
      null
    }
  }

  private fun drawableToDataUri(drawable: Drawable): String? {
    return try {
      val source =
        when (drawable) {
          is BitmapDrawable -> {
            val bmp = drawable.bitmap ?: return null
            if (bmp.isRecycled) return null
            bmp
          }
          else -> {
            // Drawn at the final size: a phone's adaptive icons are 300 px or more each.
            val width = drawable.intrinsicWidth.takeIf { it > 0 }?.coerceAtMost(MAX_ICON_PX) ?: MAX_ICON_PX
            val height = drawable.intrinsicHeight.takeIf { it > 0 }?.coerceAtMost(MAX_ICON_PX) ?: MAX_ICON_PX
            val bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bmp)
            drawable.setBounds(0, 0, canvas.width, canvas.height)
            drawable.draw(canvas)
            bmp
          }
        }

      // Cap size so listing hundreds of apps doesn't OOM on low-RAM devices.
      val scaled = scaleBitmap(source, MAX_ICON_PX)
      val stream = ByteArrayOutputStream()
      scaled.compress(Bitmap.CompressFormat.PNG, 85, stream)
      if (scaled !== source) scaled.recycle()
      "data:image/png;base64," + Base64.encodeToString(stream.toByteArray(), Base64.NO_WRAP)
    } catch (_: Exception) {
      null
    }
  }

  private fun scaleBitmap(bitmap: Bitmap, maxPx: Int): Bitmap {
    val largest = maxOf(bitmap.width, bitmap.height)
    if (largest <= maxPx) return bitmap
    val scale = maxPx.toFloat() / largest.toFloat()
    val width = (bitmap.width * scale).toInt().coerceAtLeast(1)
    val height = (bitmap.height * scale).toInt().coerceAtLeast(1)
    return Bitmap.createScaledBitmap(bitmap, width, height, true)
  }

  companion object {
    private const val TAG = "MoniAndroidApps"
    private const val MAX_ICON_PX = 96
    /** The task name index.js registers for a queue run. */
    private const val QUEUE_RUN_TASK = "MoniQueueRun"
    /** A run past this lets the timers pause again while Moni is in the background. */
    private const val QUEUE_RUN_TIMEOUT_MS = 10 * 60_000L
  }
}
