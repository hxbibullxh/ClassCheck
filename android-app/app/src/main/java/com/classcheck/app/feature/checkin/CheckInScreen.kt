package com.classcheck.app.feature.checkin

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Place
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.classcheck.app.ClassCheckApp
import com.classcheck.app.core.AppError
import com.classcheck.app.core.ErrorCopy
import com.classcheck.app.domain.LocationCaptureResult
import com.classcheck.app.location.captureCurrentLocation
import com.classcheck.app.location.hasLocationPermission
import com.classcheck.app.ui.components.AppAlert
import com.classcheck.app.ui.components.ClassCheckScaffold
import com.classcheck.app.ui.components.InfoRow
import com.classcheck.app.ui.components.PillTone
import com.classcheck.app.ui.components.PrimaryButton
import com.classcheck.app.ui.components.SecondaryButton
import com.classcheck.app.ui.components.SectionCard
import com.classcheck.app.ui.components.StatusPill
import com.classcheck.app.ui.formatCountdown
import com.classcheck.app.ui.formatDateTime
import com.classcheck.app.ui.theme.AccentSoft
import com.classcheck.app.ui.theme.Ink900
import com.classcheck.app.ui.theme.Ink950
import com.classcheck.app.ui.theme.Slate500
import com.classcheck.app.ui.theme.Success
import com.classcheck.app.ui.theme.SuccessSoft
import com.classcheck.app.ui.theme.Warning
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.time.Duration
import java.time.Instant
import kotlin.math.roundToInt

@Composable
fun CheckInScreen(
    sessionId: String,
    token: String,
    onBack: () -> Unit,
    onDone: () -> Unit,
    onSetupIdentity: () -> Unit,
) {
    val context = LocalContext.current
    val app = context.applicationContext as ClassCheckApp
    val viewModel: CheckInViewModel = viewModel(
        key = "$sessionId/$token",
        factory = CheckInViewModel.factory(app, sessionId, token),
    )
    val state by viewModel.state.collectAsStateWithLifecycle()
    val scope = rememberCoroutineScope()

    var localError by remember { mutableStateOf<AppError?>(null) }
    var capturing by remember { mutableStateOf(false) }
    var nowMillis by remember { mutableLongStateOf(System.currentTimeMillis()) }

    // Drive the client-side countdown only while a live preview is on screen.
    LaunchedEffect(state.preview?.tokenExpiresAt, state.receipt) {
        if (state.preview == null || state.receipt != null) return@LaunchedEffect
        while (true) {
            nowMillis = System.currentTimeMillis()
            delay(1_000)
        }
    }

    fun openAppSettings() {
        val intent = Intent(
            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.fromParts("package", context.packageName, null),
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        runCatching { context.startActivity(intent) }
    }

    fun captureAndSubmit() {
        if (capturing) return
        localError = null
        viewModel.clearSubmitError()
        capturing = true
        scope.launch {
            try {
                when (val result = captureCurrentLocation(context)) {
                    is LocationCaptureResult.Success -> viewModel.submit(result.fix)
                    is LocationCaptureResult.Failure -> {
                        localError = ErrorCopy.forCode(result.code)
                    }
                }
            } finally {
                capturing = false
            }
        }
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions(),
    ) { result ->
        val granted = result[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            result[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        if (granted) {
            captureAndSubmit()
        } else {
            localError = ErrorCopy.forCode("LOCATION_PERMISSION_DENIED")
        }
    }

    fun verify() {
        if (hasLocationPermission(context)) {
            captureAndSubmit()
        } else {
            permissionLauncher.launch(
                arrayOf(
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION,
                ),
            )
        }
    }

    ClassCheckScaffold(title = "Check in", onBack = onBack) { padding ->
        when {
            state.previewLoading && state.preview == null -> {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding),
                    contentAlignment = Alignment.Center,
                ) {
                    CircularProgressIndicator()
                }
            }

            state.preview == null -> {
                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding)
                        .padding(horizontal = 20.dp),
                    contentPadding = PaddingValues(top = 8.dp, bottom = 36.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                ) {
                    item {
                        AppAlert(
                            title = "This link is no longer valid",
                            body = state.previewError?.message
                                ?: "This QR code has expired or the session is unavailable. Ask your lecturer to show the current code.",
                            tone = PillTone.Warning,
                            requestId = state.previewError?.requestId,
                        )
                    }
                    item {
                        SectionCard {
                            Text(
                                "What to do next",
                                style = MaterialTheme.typography.titleMedium,
                                color = Ink950,
                            )
                            Text(
                                "Scan the QR code currently on your lecturer's screen. Codes are replaced when they expire or when the lecturer refreshes them.",
                                color = Slate500,
                                style = MaterialTheme.typography.bodyMedium,
                                modifier = Modifier.padding(top = 6.dp),
                            )
                            PrimaryButton(
                                text = "Try loading again",
                                onClick = viewModel::loadPreview,
                                loading = state.previewLoading,
                                modifier = Modifier.padding(top = 14.dp),
                            )
                            SecondaryButton(
                                text = "Back to start",
                                onClick = onBack,
                                modifier = Modifier.padding(top = 8.dp),
                            )
                        }
                    }
                }
            }

            state.receipt != null -> {
                ReceiptContent(
                    receipt = state.receipt!!,
                    onDone = onDone,
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding),
                )
            }

            else -> {
                val preview = state.preview!!
                val expiresIn = secondsUntil(preview.tokenExpiresAt, nowMillis)
                val endsIn = secondsUntil(preview.sessionEndsAt, nowMillis)
                val expired = expiresIn != null && expiresIn <= 0
                val ended = endsIn != null && endsIn <= 0
                val identityComplete = state.identity.isComplete

                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding)
                        .padding(horizontal = 20.dp),
                    contentPadding = PaddingValues(top = 8.dp, bottom = 36.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                ) {
                    item {
                        SectionCard {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                StatusPill(
                                    text = when {
                                        ended -> "Session ended"
                                        expired -> "Code expired"
                                        else -> "Open for check-in"
                                    },
                                    tone = if (ended || expired) PillTone.Closed else PillTone.Open,
                                )
                                Spacer(Modifier.weight(1f))
                                Text(
                                    preview.courseCode,
                                    color = Slate500,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Medium,
                                )
                            }
                            Text(
                                preview.courseTitle,
                                style = MaterialTheme.typography.titleLarge,
                                color = Ink950,
                                modifier = Modifier.padding(top = 12.dp),
                            )
                            Text(
                                "With ${preview.lecturerDisplayName}",
                                color = Slate500,
                                style = MaterialTheme.typography.bodyMedium,
                                modifier = Modifier.padding(top = 2.dp),
                            )

                            Spacer(Modifier.height(14.dp))
                            InfoRow("Session ends", formatDateTime(preview.sessionEndsAt))
                            InfoRow(
                                "QR code",
                                when {
                                    expired -> "Expired"
                                    expiresIn != null -> "Expires in ${formatCountdown(expiresIn)}"
                                    else -> "Current code"
                                },
                            )
                        }
                    }

                    if (expired || ended) {
                        item {
                            AppAlert(
                                title = if (ended) "This session has closed" else "The QR code expired",
                                body = if (ended) {
                                    "Your lecturer has closed this attendance session. Ask whether a new session will be opened."
                                } else {
                                    "Ask your lecturer to display the current QR code, then scan it again."
                                },
                                tone = PillTone.Warning,
                            )
                        }
                    }

                    item {
                        SectionCard {
                            Text(
                                "Checking in as",
                                style = MaterialTheme.typography.titleMedium,
                                color = Ink950,
                            )
                            if (identityComplete) {
                                Text(
                                    state.identity.username,
                                    color = Ink950,
                                    fontWeight = FontWeight.SemiBold,
                                    fontSize = 15.sp,
                                    modifier = Modifier.padding(top = 10.dp),
                                )
                                Text(
                                    maskRegistration(state.identity.registrationNumber),
                                    color = Slate500,
                                    fontSize = 13.sp,
                                    modifier = Modifier.padding(top = 2.dp),
                                )
                                SecondaryButton(
                                    text = "Edit my details",
                                    onClick = onSetupIdentity,
                                    modifier = Modifier.padding(top = 12.dp),
                                )
                            } else {
                                AppAlert(
                                    title = "Identity needed",
                                    body = "Set up the username and registration number that appear on your class roster before checking in.",
                                    tone = PillTone.Warning,
                                )
                                PrimaryButton(
                                    text = "Set up my identity",
                                    onClick = onSetupIdentity,
                                    modifier = Modifier.padding(top = 12.dp),
                                )
                            }
                        }
                    }

                    item {
                        SectionCard {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Surface(color = AccentSoft, shape = RoundedCornerShape(12.dp)) {
                                    Icon(
                                        Icons.Filled.Place,
                                        contentDescription = null,
                                        tint = Ink900,
                                        modifier = Modifier
                                            .padding(9.dp)
                                            .size(22.dp),
                                    )
                                }
                                Spacer(Modifier.width(12.dp))
                                Text(
                                    "One location check",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = Ink950,
                                )
                            }
                            Text(
                                "When you tap the button, ClassCheck reads your location once to confirm you are near the classroom. It does not track you in the background and your coordinates are not stored.",
                                color = Slate500,
                                style = MaterialTheme.typography.bodyMedium,
                                modifier = Modifier.padding(top = 10.dp),
                            )
                            PrimaryButton(
                                text = if (capturing) "Reading your location…" else "Verify location and mark attendance",
                                onClick = ::verify,
                                enabled = identityComplete && !expired && !ended,
                                loading = state.submitting || capturing,
                                modifier = Modifier.padding(top = 16.dp),
                            )
                            if (state.submitting) {
                                Text(
                                    "Sending your check-in. Keep this screen open until the server confirms.",
                                    color = Slate500,
                                    fontSize = 12.sp,
                                    textAlign = TextAlign.Center,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(top = 8.dp),
                                )
                            }
                        }
                    }

                    if (localError != null) {
                        item {
                            AppAlert(
                                title = "Location not submitted",
                                body = localError!!.message,
                                tone = PillTone.Warning,
                                requestId = localError!!.requestId,
                            )
                            if (localError!!.code == "LOCATION_PERMISSION_DENIED") {
                                SecondaryButton(
                                    text = "Open app settings",
                                    onClick = ::openAppSettings,
                                    modifier = Modifier.padding(top = 8.dp),
                                )
                            }
                        }
                    }

                    if (state.submitError != null) {
                        item {
                            val error = state.submitError!!
                            AppAlert(
                                title = "Attendance not recorded",
                                body = error.message,
                                tone = PillTone.Warning,
                                requestId = error.requestId,
                            )
                            if (error.retryable) {
                                PrimaryButton(
                                    text = "Try again",
                                    onClick = ::verify,
                                    enabled = identityComplete && !expired && !ended,
                                    loading = state.submitting || capturing,
                                    modifier = Modifier.padding(top = 8.dp),
                                )
                            }
                            if (!identityComplete || error.code == "IDENTITY_OR_ENROLMENT_INVALID") {
                                SecondaryButton(
                                    text = "Review my details",
                                    onClick = onSetupIdentity,
                                    modifier = Modifier.padding(top = 8.dp),
                                )
                            }
                        }
                    }

                    item {
                        AppAlert(
                            title = "The server confirms attendance",
                            body = "Nothing is marked present until the server accepts your check-in. Your lecturer sees your name, registration number, check-in time, distance and reported accuracy — not your coordinates.",
                            tone = PillTone.Closed,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun ReceiptContent(
    receipt: com.classcheck.app.data.repository.CheckInReceipt,
    onDone: () -> Unit,
    modifier: Modifier = Modifier,
) {
    LazyColumn(
        modifier = modifier.padding(horizontal = 20.dp),
        contentPadding = PaddingValues(top = 8.dp, bottom = 36.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item {
            SectionCard {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 6.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Box(
                        modifier = Modifier
                            .size(64.dp)
                            .background(SuccessSoft, RoundedCornerShape(50)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            Icons.Filled.Check,
                            contentDescription = null,
                            tint = Success,
                            modifier = Modifier.size(32.dp),
                        )
                    }
                }
                Text(
                    "Attendance recorded",
                    style = MaterialTheme.typography.headlineMedium,
                    color = Ink950,
                    textAlign = TextAlign.Center,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 16.dp),
                )
                Text(
                    "The server confirmed your check-in. Keep this receipt as confirmation.",
                    color = Slate500,
                    style = MaterialTheme.typography.bodyMedium,
                    textAlign = TextAlign.Center,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 6.dp),
                )

                Spacer(Modifier.height(18.dp))
                InfoRow("Course", receipt.courseCode)
                InfoRow("Checked in", formatDateTime(receipt.checkedInAt))
                InfoRow("Distance", "${receipt.distanceM.roundToInt()} m from the classroom")

                Text(
                    "Receipt code",
                    color = Slate500,
                    fontSize = 12.sp,
                    modifier = Modifier.padding(top = 18.dp),
                )
                Text(
                    receipt.receiptCode,
                    color = Ink900,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Medium,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 6.dp)
                        .background(AccentSoft, MaterialTheme.shapes.small)
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                )

                PrimaryButton(
                    text = "Back to home",
                    onClick = onDone,
                    modifier = Modifier.padding(top = 18.dp),
                )
            }
        }

        item {
            AppAlert(
                title = "Saved on this device only",
                body = "This receipt is cached locally so you can show it without a connection. Clearing it does not remove your attendance from the university record.",
                tone = PillTone.Closed,
            )
        }

        item {
            Text(
                "If your lecturer cannot see your name, show them this receipt code.",
                color = Warning,
                fontSize = 12.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

/** Masks the middle of a registration number for shoulder-surfing resistance. */
internal fun maskRegistration(value: String): String {
    if (value.length <= 4) return "•".repeat(value.length.coerceAtLeast(4))
    val visiblePrefix = value.take(3)
    val visibleSuffix = value.takeLast(2)
    val hidden = "•".repeat((value.length - 5).coerceAtLeast(2))
    return "$visiblePrefix$hidden$visibleSuffix"
}

/** Seconds from now until an ISO instant, or null when it cannot be parsed. */
internal fun secondsUntil(iso: String, nowMillis: Long): Long? = runCatching {
    Duration.between(Instant.ofEpochMilli(nowMillis), Instant.parse(iso)).seconds
}.getOrNull()
