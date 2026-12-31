package com.neveralista

import java.util.Calendar
import java.util.TimeZone

internal object ReminderTime {
    fun day(now: Calendar) = Calendar.getInstance(TimeZone.getTimeZone("UTC")).apply {
        clear()
        set(now.get(Calendar.YEAR), now.get(Calendar.MONTH), now.get(Calendar.DAY_OF_MONTH))
    }.timeInMillis / 86400000L

    fun shouldSend(deliver: Boolean, today: Long, sent: Long) = deliver && today != sent

    fun next(now: Calendar, hour: Int, firstDay: Long = day(now), sent: Long = -1L): Long {
        val today = day(now)
        return (now.clone() as Calendar).apply {
            add(Calendar.DATE, (firstDay - today).coerceAtLeast(0L).toInt())
            set(Calendar.HOUR_OF_DAY, hour)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            if (!after(now) || day(this) == sent) add(Calendar.DATE, 1)
        }.timeInMillis
    }
}
