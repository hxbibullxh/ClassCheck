package com.classcheck.app.domain

/** One foreground location reading. Never persisted as raw coordinates. */
data class LocationFix(
    val latitude: Double,
    val longitude: Double,
    val accuracyM: Double,
    val capturedAtMillis: Long,
)

sealed interface LocationCaptureResult {
    data class Success(val fix: LocationFix) : LocationCaptureResult
    data class Failure(val code: String) : LocationCaptureResult
}
