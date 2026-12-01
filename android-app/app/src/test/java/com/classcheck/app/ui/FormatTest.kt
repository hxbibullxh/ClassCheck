package com.classcheck.app.ui

import org.junit.Assert.assertEquals
import org.junit.Test

class FormatTest {
    @Test
    fun `formats a countdown as minutes and seconds`() {
        assertEquals("00:00", formatCountdown(0))
        assertEquals("00:09", formatCountdown(9))
        assertEquals("01:05", formatCountdown(65))
        assertEquals("90:00", formatCountdown(5400))
    }

    @Test
    fun `clamps negative countdowns`() {
        assertEquals("00:00", formatCountdown(-30))
    }

    @Test
    fun `returns the input when a timestamp cannot be parsed`() {
        assertEquals("not-a-date", formatDateTime("not-a-date"))
        assertEquals("not-a-date", formatTime("not-a-date"))
    }

    @Test
    fun `formats a valid timestamp in the device zone`() {
        val iso = "2026-11-23T10:05:00Z"

        assertEquals(true, Regex("^\\d{2}:\\d{2}$").matches(formatTime(iso)))
        assertEquals(true, formatDateTime(iso).contains("2026"))
    }
}
