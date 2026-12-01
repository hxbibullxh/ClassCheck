package com.classcheck.app.feature.privacy

import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.classcheck.app.BuildConfig
import com.classcheck.app.ClassCheckApp
import com.classcheck.app.data.repository.StoredIdentity
import com.classcheck.app.feature.checkin.maskRegistration
import com.classcheck.app.location.hasLocationPermission
import com.classcheck.app.ui.components.AppAlert
import com.classcheck.app.ui.components.ClassCheckScaffold
import com.classcheck.app.ui.components.InfoRow
import com.classcheck.app.ui.components.PillTone
import com.classcheck.app.ui.components.PrimaryButton
import com.classcheck.app.ui.components.SecondaryButton
import com.classcheck.app.ui.components.SectionCard
import com.classcheck.app.ui.theme.Ink950
import com.classcheck.app.ui.theme.Slate500
import kotlinx.coroutines.launch

@Composable
fun PrivacyScreen(onBack: () -> Unit) {
    val context = LocalContext.current
    val app = context.applicationContext as ClassCheckApp
    val scope = rememberCoroutineScope()
    val lifecycleOwner = LocalLifecycleOwner.current

    val identity by app.container.identityStore.identity
        .collectAsStateWithLifecycle(initialValue = StoredIdentity())
    val receipts by app.container.receiptRepository.receipts
        .collectAsStateWithLifecycle(initialValue = emptyList())

    var locationGranted by remember { mutableStateOf(hasLocationPermission(context)) }
    var confirmClearReceipts by remember { mutableStateOf(false) }
    var confirmClearIdentity by remember { mutableStateOf(false) }

    // Permission state can change while the user is in system settings.
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                locationGranted = hasLocationPermission(context)
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    fun openAppSettings() {
        val intent = Intent(
            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.fromParts("package", context.packageName, null),
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        runCatching { context.startActivity(intent) }
    }

    if (confirmClearReceipts) {
        AlertDialog(
            onDismissRequest = { confirmClearReceipts = false },
            title = { Text("Clear cached receipts?") },
            text = {
                Text(
                    "The ${receipts.size} receipt${if (receipts.size == 1) "" else "s"} stored on this " +
                        "device will be deleted. Your official attendance record stays with the university.",
                )
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        confirmClearReceipts = false
                        scope.launch { app.container.receiptRepository.clear() }
                    },
                ) { Text("Clear receipts") }
            },
            dismissButton = {
                TextButton(onClick = { confirmClearReceipts = false }) { Text("Cancel") }
            },
        )
    }

    if (confirmClearIdentity) {
        AlertDialog(
            onDismissRequest = { confirmClearIdentity = false },
            title = { Text("Remove your details?") },
            text = {
                Text(
                    "Your username and registration number will be removed from this device. " +
                        "You will need to enter them again before the next check-in.",
                )
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        confirmClearIdentity = false
                        scope.launch { app.container.identityStore.clear() }
                    },
                ) { Text("Remove details") }
            },
            dismissButton = {
                TextButton(onClick = { confirmClearIdentity = false }) { Text("Keep them") }
            },
        )
    }

    ClassCheckScaffold(title = "Privacy and help", onBack = onBack) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 20.dp),
            contentPadding = PaddingValues(top = 8.dp, bottom = 36.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            item {
                Column {
                    Text(
                        "Your data, without surprises",
                        style = MaterialTheme.typography.headlineMedium,
                        color = Ink950,
                    )
                    Text(
                        "What ClassCheck collects, when it leaves your phone, and what stays behind.",
                        color = Slate500,
                        style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier.padding(top = 6.dp),
                    )
                }
            }

            item {
                SectionCard {
                    Text(
                        "Location, once",
                        style = MaterialTheme.typography.titleMedium,
                        color = Ink950,
                    )
                    Text(
                        "ClassCheck reads your location only after you tap the verify button on an open session. " +
                            "The reading is sent to the university server to confirm you are near the configured classroom. " +
                            "The server stores the calculated distance and reported accuracy — not your coordinates.",
                        color = Slate500,
                        style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier.padding(top = 6.dp),
                    )
                    Spacer(Modifier.height(8.dp))
                    InfoRow("Background tracking", "Never")
                    InfoRow("Readings per check-in", "One foreground fix")
                    InfoRow(
                        "Location permission",
                        if (locationGranted) "Allowed" else "Not allowed",
                    )
                    SecondaryButton(
                        text = "Open app settings",
                        onClick = ::openAppSettings,
                        modifier = Modifier.padding(top = 12.dp),
                    )
                }
            }

            item {
                SectionCard {
                    Text(
                        "Who can see your attendance",
                        style = MaterialTheme.typography.titleMedium,
                        color = Ink950,
                    )
                    Text(
                        "Your lecturer sees your roster name, registration number, check-in time, distance from the classroom " +
                            "and the accuracy your device reported. University administrators may review attendance records " +
                            "and audit logs for legitimate academic administration.",
                        color = Slate500,
                        style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier.padding(top = 6.dp),
                    )
                    Text(
                        "ClassCheck never shows your location history to other students, and the app does not read contacts, " +
                            "photos, files or microphone.",
                        color = Slate500,
                        style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier.padding(top = 8.dp),
                    )
                }
            }

            item {
                SectionCard {
                    Text(
                        "Camera",
                        style = MaterialTheme.typography.titleMedium,
                        color = Ink950,
                    )
                    Text(
                        "The QR scanner is provided by Google Code Scanner. The camera opens only while you choose to scan, " +
                            "and frames are not saved by ClassCheck. You can always paste the check-in link instead.",
                        color = Slate500,
                        style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier.padding(top = 6.dp),
                    )
                }
            }

            item {
                SectionCard {
                    Text(
                        "Data stored on this device",
                        style = MaterialTheme.typography.titleMedium,
                        color = Ink950,
                    )
                    Text(
                        "Your roster identity and confirmed receipts live in the app's private storage. " +
                            "They are not a cloud backup and are removed if you uninstall the app.",
                        color = Slate500,
                        style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier.padding(top = 6.dp),
                    )
                    Spacer(Modifier.height(10.dp))
                    InfoRow(
                        "Roster identity",
                        if (identity.isComplete) {
                            "${identity.username} · ${maskRegistration(identity.registrationNumber)}"
                        } else {
                            "Not saved"
                        },
                    )
                    InfoRow(
                        "Cached receipts",
                        "${receipts.size} on this device",
                    )

                    SecondaryButton(
                        text = "Clear cached receipts",
                        onClick = { confirmClearReceipts = true },
                        enabled = receipts.isNotEmpty(),
                        modifier = Modifier.padding(top = 12.dp),
                    )
                    SecondaryButton(
                        text = "Remove my details from this device",
                        onClick = { confirmClearIdentity = true },
                        enabled = identity.isComplete,
                        modifier = Modifier.padding(top = 8.dp),
                    )
                }
            }

            item {
                SectionCard {
                    Text(
                        "If something goes wrong",
                        style = MaterialTheme.typography.titleMedium,
                        color = Ink950,
                    )
                    HelpLine(
                        "The QR code expired",
                        "Codes last five minutes by default. Ask your lecturer to display the current one.",
                    )
                    HelpLine(
                        "You appear to be outside the classroom",
                        "Move closer to the configured classroom and verify again. Your lecturer sets the allowed radius.",
                    )
                    HelpLine(
                        "Your location is not accurate enough",
                        "Step near a window or outdoors, wait a moment, then try again.",
                    )
                    HelpLine(
                        "Your enrolment is not recognised",
                        "Check the username and registration number against your class roster, or ask your lecturer to confirm your enrolment.",
                    )
                    HelpLine(
                        "You already have a receipt",
                        "Each session records attendance once. Check Receipts before retrying.",
                    )
                }
            }

            item {
                PrimaryButton(
                    text = "Back to home",
                    onClick = onBack,
                )
            }

            item {
                AppAlert(
                    title = "ClassCheck ${BuildConfig.VERSION_NAME}",
                    body = "University attendance demo. Attendance is decided by the server; this app never marks you present on its own.",
                    tone = PillTone.Closed,
                )
            }
        }
    }
}

@Composable
private fun HelpLine(title: String, body: String) {
    Column(modifier = Modifier.padding(top = 12.dp)) {
        Text(title, color = Ink950, fontWeight = FontWeight.Medium, fontSize = 13.sp)
        Text(
            body,
            color = Slate500,
            fontSize = 13.sp,
            lineHeight = 19.sp,
            modifier = Modifier.padding(top = 2.dp),
        )
    }
}
