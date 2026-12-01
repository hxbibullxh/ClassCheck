package com.classcheck.app.core

/** A safe, user-presentable error derived from the API envelope or the network layer. */
data class AppError(
    val code: String,
    val message: String,
    val retryable: Boolean,
    val requestId: String? = null,
)

sealed interface ApiResult<out T> {
    data class Success<T>(val value: T) : ApiResult<T>
    data class Failure(val error: AppError) : ApiResult<Nothing>
}

object ErrorCopy {
    fun forCode(code: String, fallbackMessage: String? = null, requestId: String? = null): AppError {
        val copy = when (code) {
            "INVALID_OR_EXPIRED_QR" -> "This QR code has expired. Ask your lecturer to show the current code." to false
            "SESSION_CLOSED" -> "This attendance session is closed. Ask your lecturer whether attendance is still being taken." to false
            "SESSION_NOT_FOUND" -> "This link does not match a current class. Scan the QR code your lecturer is displaying." to false
            "IDENTITY_OR_ENROLMENT_INVALID" -> "We could not confirm your enrolment. Check your username and registration number, or ask your lecturer." to false
            "OUTSIDE_RADIUS" -> "You appear to be outside the classroom area. Move closer and try again." to true
            "LOW_LOCATION_ACCURACY" -> "Your location is not precise enough. Move near a window and try again." to true
            "STALE_LOCATION" -> "Your location reading is too old. Capture it again and resubmit." to true
            "ALREADY_RECORDED" -> "Attendance is already recorded for this session. You do not need to submit again." to false
            "RATE_LIMITED", "RATE_LIMITED_HINT" -> "Too many attempts. Wait a minute, then try again." to true
            "LOCATION_PERMISSION_DENIED" -> "Location permission is required for check-in. Allow it in system settings, then try again." to false
            "LOCATION_UNAVAILABLE" -> "Your location could not be read. Make sure location services are on, then try again." to true
            "LOCATION_TIMEOUT" -> "Your location took too long to read. Move to a clearer area and try again." to true
            "NETWORK_ERROR" -> "Could not reach ClassCheck. Check your connection and try again." to true
            "INTERNAL_ERROR" -> "Something went wrong. Your attendance was not confirmed. Try again." to true
            else -> (fallbackMessage ?: "The check-in could not be completed. Try again while the session is still open.") to true
        }
        return AppError(code = code, message = copy.first, retryable = copy.second, requestId = requestId)
    }
}
