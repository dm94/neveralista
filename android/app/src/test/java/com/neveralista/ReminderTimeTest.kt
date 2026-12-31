package com.neveralista

import java.util.Calendar
import java.util.TimeZone
import org.junit.Assert.*
import org.junit.Test

class ReminderTimeTest {
    private fun date(d: Int, hour: Int) = Calendar.getInstance(TimeZone.getTimeZone("Europe/Madrid")).apply {
        clear()
        set(2026, Calendar.MARCH, d, hour, 0)
    }

    @Test fun reschedulesAcrossDaylightSaving() {
        assertEquals(date(29, 9).timeInMillis, ReminderTime.next(date(28, 9), 9))
        assertEquals(date(29, 9).timeInMillis, ReminderTime.next(date(29, 0), 9))
        assertEquals(date(31, 9).timeInMillis, ReminderTime.next(date(28, 10), 9, ReminderTime.day(date(31, 0))))
    }

    @Test fun skipsAlreadySentDaysAndBootEvents() {
        val today = ReminderTime.day(date(29, 0))
        assertFalse(ReminderTime.shouldSend(true, today, today))
        assertFalse(ReminderTime.shouldSend(false, today, today - 1))
        assertTrue(ReminderTime.shouldSend(true, today, today - 1))
        assertEquals(date(30, 12).timeInMillis, ReminderTime.next(date(29, 10), 12, sent = today))
    }
}
