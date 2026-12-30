package com.neveralista

import android.app.*
import android.content.*
import android.os.Build
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import org.json.JSONArray
import java.util.Calendar
import java.util.TimeZone

class ReminderPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext) = listOf(ReminderModule(context))
    override fun createViewManagers(context: ReactApplicationContext) = emptyList<ViewManager<*, *>>()
}

class ReminderModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "ExpiryReminders"

    @ReactMethod
    fun schedule(items: String, hour: Int, days: Int) {
        context.runOnUiQueueThread {
            context.getSharedPreferences("expiry", Context.MODE_PRIVATE).edit()
                .putString("items", items).putInt("hour", hour).putInt("days", days).apply()
            ReminderReceiver().update(context, false)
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
        val next = (now.clone() as Calendar).apply {
            set(Calendar.HOUR_OF_DAY, prefs.getInt("hour", 9))
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            if (!after(now)) add(Calendar.DATE, 1)
        }
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.timeInMillis, alarm)
        if (!deliver || !manager.areNotificationsEnabled()) return
        val today = Calendar.getInstance(TimeZone.getTimeZone("UTC")).apply {
            clear()
            set(now.get(Calendar.YEAR), now.get(Calendar.MONTH), now.get(Calendar.DAY_OF_MONTH))
        }.timeInMillis / 86400000L
        if (prefs.getLong("sent", -1L) == today) return
        val messages = mutableListOf<String>()
        for (i in 0 until items.length()) {
            val item = items.getJSONObject(i)
            val left = item.getLong("expiresAt") / 86400000L - today
            if (left > prefs.getInt("days", 3)) continue
            val suffix = when {
                left < 0 -> "ya ha caducado"
                left == 0L -> "caduca hoy"
                left == 1L -> "caduca mañana"
                else -> "caduca en $left días"
            }
            messages.add(item.getString("name") + " " + suffix)
        }
        if (messages.isEmpty()) return
        val builder = if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(NotificationChannel("expiry", "Caducidades", NotificationManager.IMPORTANCE_DEFAULT))
            Notification.Builder(context, "expiry")
        } else Notification.Builder(context)
        val open = PendingIntent.getActivity(context, 0, Intent(context, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        val body = messages.joinToString("\n")
        try {
            manager.notify(1, builder.setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle("Caducidades · ${messages.size}").setContentText(body)
                .setStyle(Notification.BigTextStyle().bigText(body)).setContentIntent(open)
                .setAutoCancel(true).build())
            prefs.edit().putLong("sent", today).apply()
        } catch (_: SecurityException) {
            // El usuario puede revocar el permiso durante la entrega.
        }
    }
}
