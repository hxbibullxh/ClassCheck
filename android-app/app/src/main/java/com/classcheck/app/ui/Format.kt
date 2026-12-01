package com.classcheck.app.ui

import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

private val dateTimeFormatter = DateTimeFormatter.ofPattern("d MMM yyyy, HH:mm")
private val timeFormatter = DateTimeFormatter.ofPattern("HH:mm")

fun formatDateTime(iso: String): String = runCatching {
    dateTimeFormatter.withZone(ZoneId.systemDefault()).format(Instant.parse(iso))
}.getOrDefault(iso)

fun formatTime(iso: String): String = runCatching {
    timeFormatter.withZone(ZoneId.systemDefault()).format(Instant.parse(iso))
}.getOrDefault(iso)

fun formatCountdown(totalSeconds: Long): String {
    val clamped = totalSeconds.coerceAtLeast(0)
    val minutes = clamped / 60
    val seconds = clamped % 60
    return "%02d:%02d".format(minutes, seconds)
}
