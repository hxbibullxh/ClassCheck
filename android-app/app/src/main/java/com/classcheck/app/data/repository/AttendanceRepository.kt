package com.classcheck.app.data.repository

import com.classcheck.app.core.ApiResult
import com.classcheck.app.core.AppError
import com.classcheck.app.core.ErrorCopy
import com.classcheck.app.data.remote.ApiEnvelope
import com.classcheck.app.data.remote.CheckInRequest
import com.classcheck.app.data.remote.ClassCheckApi
import com.classcheck.app.data.remote.LocationDto
import com.classcheck.app.domain.LocationFix
import retrofit2.Response
import java.io.IOException
import java.time.Instant

data class SessionPreview(
    val sessionId: String,
    val courseCode: String,
    val courseTitle: String,
    val lecturerDisplayName: String,
    val sessionEndsAt: String,
    val tokenExpiresAt: String,
)

data class CheckInReceipt(
    val attendanceId: String,
    val receiptCode: String,
    val courseCode: String,
    val checkedInAt: String,
    val distanceM: Double,
)

class AttendanceRepository(private val api: ClassCheckApi) {

    suspend fun preview(sessionId: String, token: String): ApiResult<SessionPreview> =
        request({ api.preview(sessionId, token) }) { dto ->
            SessionPreview(
                sessionId = dto.sessionId,
                courseCode = dto.courseCode,
                courseTitle = dto.courseTitle,
                lecturerDisplayName = dto.lecturerDisplayName,
                sessionEndsAt = dto.sessionEndsAt,
                tokenExpiresAt = dto.tokenExpiresAt,
            )
        }

    suspend fun checkIn(
        sessionId: String,
        token: String,
        username: String,
        registrationNumber: String,
        fix: LocationFix,
        idempotencyKey: String,
    ): ApiResult<CheckInReceipt> = request({
        api.checkIn(
            CheckInRequest(
                sessionId = sessionId,
                token = token,
                username = username,
                registrationNumber = registrationNumber,
                location = LocationDto(
                    latitude = fix.latitude,
                    longitude = fix.longitude,
                    accuracyM = fix.accuracyM,
                    capturedAt = Instant.ofEpochMilli(fix.capturedAtMillis).toString(),
                ),
                idempotencyKey = idempotencyKey,
            ),
        )
    }) { dto ->
        CheckInReceipt(
            attendanceId = dto.attendanceId,
            receiptCode = dto.receiptCode,
            courseCode = dto.courseCode,
            checkedInAt = dto.checkedInAt,
            distanceM = dto.distanceM,
        )
    }

    private suspend fun <T, R> request(
        block: suspend () -> Response<ApiEnvelope<T>>,
        map: (T) -> R,
    ): ApiResult<R> {
        return try {
            val response = block()
            val envelope = response.body()
            if (response.isSuccessful && envelope?.success == true && envelope.data != null) {
                ApiResult.Success(map(envelope.data))
            } else {
                val error = envelope?.error
                val safe: AppError = if (error != null) {
                    AppError(error.code, error.message, error.retryable, envelope.requestId)
                } else if (response.code() >= 500) {
                    ErrorCopy.forCode("INTERNAL_ERROR")
                } else {
                    ErrorCopy.forCode(
                        "HTTP_${response.code()}",
                        "The server could not complete the request. Please try again.",
                        envelope?.requestId,
                    )
                }
                ApiResult.Failure(safe)
            }
        } catch (exception: IOException) {
            ApiResult.Failure(ErrorCopy.forCode("NETWORK_ERROR"))
        } catch (exception: Exception) {
            ApiResult.Failure(ErrorCopy.forCode("INTERNAL_ERROR"))
        }
    }
}
