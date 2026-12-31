package com.neveralista

import android.app.*
import android.content.*
import android.os.Build
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import org.json.JSONArray
import java.util.Calendar


class ReminderPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext) = listOf(ReminderModule(context), BackupFiles(context))
    override fun createViewManagers(context: ReactApplicationContext) = emptyList<ViewManager<*, *>>()
}

class ReminderModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "ExpiryReminders"

    @ReactMethod
    fun setLanguage(language: String) {
        context.getSharedPreferences("expiry", Context.MODE_PRIVATE).edit().putString("language", language).apply()
        channel(context)
    }

    @ReactMethod
    fun status(promise: Promise) {
        try {
            val manager = context.getSystemService(NotificationManager::class.java)
            val prefs = context.getSharedPreferences("expiry", Context.MODE_PRIVATE)
            val items = JSONArray(prefs.getString("items", "[]"))
            val expiry = (0 until items.length()).minOfOrNull { items.getJSONObject(it).getLong("expiresAt") }
            val next = expiry?.let {
                ReminderTime.next(Calendar.getInstance(), prefs.getInt("hour", 9),
                    it / 86400000L - prefs.getInt("days", 3), prefs.getLong("sent", -1))
            }
            promise.resolve(Arguments.createMap().apply {
                putBoolean("permission", manager.areNotificationsEnabled())
                putBoolean("channel", channel(context))
                putBoolean("battery", context.getSystemService(android.os.PowerManager::class.java).isPowerSaveMode)
                putBoolean("restricted", Build.VERSION.SDK_INT >= 28 &&
                    context.getSystemService(ActivityManager::class.java).isBackgroundRestricted)
                if (next != null) putDouble("next", next.toDouble())
            })
        } catch (e: Exception) { promise.reject("STATUS", e) }
    }

    @ReactMethod
    fun testNotification(promise: Promise) {
        try {
            promise.resolve(post(context, 2, if (english(context)) "Test reminder" else "Aviso de prueba", "NeveraLista"))
        } catch (e: Exception) { promise.reject("TEST", e) }
    }

    @ReactMethod
    fun openSettings() {
        val intent = if (Build.VERSION.SDK_INT >= 26) {
            Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, context.packageName)
        } else Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            android.net.Uri.parse("package:" + context.packageName))
        context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    @ReactMethod
    fun schedule(items: String, hour: Int, days: Int, promise: Promise) {
        try {
            context.getSharedPreferences("expiry", Context.MODE_PRIVATE).edit()
                .putString("items", items).putInt("hour", hour).putInt("days", days).apply()
            ReminderReceiver().update(context, false)
            promise.resolve(null)
        } catch (e: Exception) { promise.reject("SCHEDULE", e)
        }
    }
}

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        update(context, intent.action == "com.neveralista.REMIND")
    }

    fun update(context: Context, deliver: Boolean) {
        val prefs = context.getSharedPreferences("expiry", Context.MODE_PRIVATE)
        val items = JSONArray(prefs.getString("items", "[]") ?: "[]")
        val alarms = context.getSystemService(AlarmManager::class.java)
        val alarm = PendingIntent.getBroadcast(context, 0,
            Intent(context, ReminderReceiver::class.java).setAction("com.neveralista.REMIND"),
            PendingIntent.FLAG_IMMUTABLE)
        val manager = context.getSystemService(NotificationManager::class.java)
        if (items.length() == 0) {
            alarms.cancel(alarm)
            manager.cancel(1)
            return
        }
        val now = Calendar.getInstance()
        val sent = prefs.getLong("sent", -1L)
        val next = ReminderTime.next(now, prefs.getInt("hour", 9), sent = sent)
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, alarm)
        val today = ReminderTime.day(now)
        if (!ReminderTime.shouldSend(deliver, today, sent)) return
        val en = english(context)
        val messages = mutableListOf<String>()
        for (i in 0 until items.length()) {
            val item = items.getJSONObject(i)
            val left = item.getLong("expiresAt") / 86400000L - today
            if (left > prefs.getInt("days", 3)) continue
            val suffix = if (item.optBoolean("bestBefore")) {
                val label = if (en) "best before" else "consumo preferente"
                val time = when {
                    left < 0 -> if (en) "passed" else "superado"
                    left == 0L -> if (en) "today" else "hoy"
                    left == 1L -> if (en) "tomorrow" else "mañana"
                    else -> if (en) "in $left days" else "en $left días"
                }
                "· $label · $time"
            } else if (en) when {
                left < 0 -> "has expired"
                left == 0L -> "expires today"
                left == 1L -> "expires tomorrow"
                else -> "expires in $left days"
            } else when {
                left < 0 -> "ya ha caducado"
                left == 0L -> "caduca hoy"
                left == 1L -> "caduca mañana"
                else -> "caduca en $left días"
            }
            messages.add(item.getString("name") + " " + suffix)
        }
        if (messages.isEmpty()) return
        if (post(context, 1, title(context) + " · " + messages.size, messages.joinToString("\n"))) {
            prefs.edit().putLong("sent", today).apply()
        }
    }
}

private fun english(context: Context) =
    context.getSharedPreferences("expiry", Context.MODE_PRIVATE).getString("language", "es") == "en"

private fun title(context: Context) = if (english(context)) "Expiry reminders" else "Caducidades"

private fun channel(context: Context): Boolean {
    if (Build.VERSION.SDK_INT < 26) return true
    val manager = context.getSystemService(NotificationManager::class.java)
    manager.createNotificationChannel(NotificationChannel("expiry", title(context), NotificationManager.IMPORTANCE_DEFAULT))
    return manager.getNotificationChannel("expiry")?.importance != NotificationManager.IMPORTANCE_NONE
}

private fun post(context: Context, id: Int, heading: String, body: String): Boolean {
    val manager = context.getSystemService(NotificationManager::class.java)
    if (!manager.areNotificationsEnabled() || !channel(context)) return false
    val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(context, "expiry")
        else Notification.Builder(context)
    val open = PendingIntent.getActivity(context, 0, Intent(context, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
    return try {
        manager.notify(id, builder.setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(heading).setContentText(body)
            .setStyle(Notification.BigTextStyle().bigText(body)).setContentIntent(open)
            .setAutoCancel(true).build())
        true
    } catch (_: SecurityException) {
        false
    }
}
