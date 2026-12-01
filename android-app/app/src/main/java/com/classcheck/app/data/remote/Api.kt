package com.classcheck.app.data.remote

import com.google.gson.annotations.SerializedName
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Query

data class ApiEnvelope<T>(
    val success: Boolean,
    val data: T?,
    val error: ApiErrorDto?,
    @SerializedName("request_id") val requestId: String?,
)

data class ApiErrorDto(
    val code: String,
    val message: String,
    val retryable: Boolean = false,
)

data class PreviewDto(
    @SerializedName("session_id") val sessionId: String,
    @SerializedName("course_code") val courseCode: String,
    @SerializedName("course_title") val courseTitle: String,
    @SerializedName("lecturer_display_name") val lecturerDisplayName: String,
    val status: String,
    @SerializedName("session_ends_at") val sessionEndsAt: String,
    @SerializedName("token_expires_at") val tokenExpiresAt: String,
)

data class LocationDto(
    val latitude: Double,
    val longitude: Double,
    @SerializedName("accuracy_m") val accuracyM: Double,
    @SerializedName("captured_at") val capturedAt: String,
)

data class CheckInRequest(
    @SerializedName("session_id") val sessionId: String,
    @SerializedName("qr_token") val token: String,
    val username: String,
    @SerializedName("registration_number") val registrationNumber: String,
    val location: LocationDto,
    @SerializedName("idempotency_key") val idempotencyKey: String,
)

data class ReceiptDto(
    val status: String,
    @SerializedName("attendance_id") val attendanceId: String,
    @SerializedName("receipt_code") val receiptCode: String,
    @SerializedName("course_code") val courseCode: String,
    @SerializedName("checked_in_at") val checkedInAt: String,
    @SerializedName("distance_m") val distanceM: Double,
    val message: String,
)

interface ClassCheckApi {
    @GET("functions/v1/get-session-preview")
    suspend fun preview(
        @Query("session_id") sessionId: String,
        @Query("token") token: String,
    ): Response<ApiEnvelope<PreviewDto>>

    @POST("functions/v1/check-in")
    suspend fun checkIn(@Body body: CheckInRequest): Response<ApiEnvelope<ReceiptDto>>
}
