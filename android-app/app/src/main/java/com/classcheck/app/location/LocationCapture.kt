package com.classcheck.app.location

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import androidx.core.content.ContextCompat
import com.classcheck.app.domain.LocationCaptureResult
import com.classcheck.app.domain.LocationFix
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.tasks.CancellationTokenSource
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlin.coroutines.resume

fun hasLocationPermission(context: Context): Boolean {
    val fine = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION)
    val coarse = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION)
    return fine == PackageManager.PERMISSION_GRANTED || coarse == PackageManager.PERMISSION_GRANTED
}

/**
 * Obtains exactly one high-accuracy foreground fix when the user explicitly asks
 * to check in. No polling, no background updates, no stored coordinates.
 */
suspend fun captureCurrentLocation(context: Context): LocationCaptureResult =
    withContext(Dispatchers.IO) {
        if (!hasLocationPermission(context)) {
            return@withContext LocationCaptureResult.Failure("LOCATION_PERMISSION_DENIED")
        }

        val client = LocationServices.getFusedLocationProviderClient(context)
        val cancellation = CancellationTokenSource()

        suspendCancellableCoroutine<LocationCaptureResult> { continuation ->
            continuation.invokeOnCancellation { cancellation.cancel() }
            try {
                client.getCurrentLocation(Priority.PRIORITY_HIGH_ACCURACY, cancellation.token)
                    .addOnSuccessListener { location ->
                        if (!continuation.isActive) return@addOnSuccessListener
                        if (location == null) {
                            continuation.resume(LocationCaptureResult.Failure("LOCATION_UNAVAILABLE"))
                        } else {
                            continuation.resume(
                                LocationCaptureResult.Success(
                                    LocationFix(
                                        latitude = location.latitude,
                                        longitude = location.longitude,
                                        accuracyM = location.accuracy.toDouble(),
                                        capturedAtMillis = location.time,
                                    ),
                                ),
                            )
                        }
                    }
                    .addOnFailureListener {
                        if (continuation.isActive) {
                            continuation.resume(LocationCaptureResult.Failure("LOCATION_UNAVAILABLE"))
                        }
                    }
            } catch (security: SecurityException) {
                if (continuation.isActive) {
                    continuation.resume(LocationCaptureResult.Failure("LOCATION_PERMISSION_DENIED"))
                }
            }
        }
    }
