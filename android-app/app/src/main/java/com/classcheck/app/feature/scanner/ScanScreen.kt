package com.classcheck.app.feature.scanner

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.unit.dp
import com.classcheck.app.ClassCheckApp
import com.classcheck.app.domain.CheckInLink
import com.classcheck.app.ui.components.AccentNote
import com.classcheck.app.ui.components.AppAlert
import com.classcheck.app.ui.components.ClassCheckScaffold
import com.classcheck.app.ui.components.PillTone
import com.classcheck.app.ui.components.PrimaryButton
import com.classcheck.app.ui.components.SectionCard
import com.classcheck.app.ui.components.SecondaryButton
import com.classcheck.app.ui.theme.Ink950
import com.classcheck.app.ui.theme.Line
import com.classcheck.app.ui.theme.Slate500
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning

@Composable
fun ScanScreen(
    onBack: () -> Unit,
    onLink: (CheckInLink) -> Unit,
    onSetupIdentity: () -> Unit,
) {
    val context = LocalContext.current
    val app = context.applicationContext as ClassCheckApp
    val parser = app.container.linkParser

    var manualLink by remember { mutableStateOf("") }
    var scanning by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var identityMissing by remember { mutableStateOf(false) }

    // Read the saved identity once so the scanner can point the student at setup
    // instead of collecting location for an incomplete profile.
    androidx.compose.runtime.LaunchedEffect(Unit) {
        app.container.identityStore.identity.collect { identity ->
            identityMissing = !identity.isComplete
        }
    }

    fun handleRaw(raw: String?) {
        if (raw.isNullOrBlank()) {
            error = "That code did not contain a link. Ask your lecturer for the current QR code."
            return
        }
        val link = parser.parse(raw)
        if (link == null) {
            error = "That code is not a ClassCheck attendance link. Scan the code your lecturer is displaying."
            return
        }
        error = null
        onLink(link)
    }

    fun startScanner() {
        error = null
        scanning = true
        val options = GmsBarcodeScannerOptions.Builder()
            .setBarcodeFormats(Barcode.FORMAT_QR_CODE)
            .enableAutoZoom()
            .build()

        GmsBarcodeScanning.getClient(context, options)
            .startScan()
            .addOnSuccessListener { barcode -> handleRaw(barcode.rawValue) }
            .addOnCanceledListener { scanning = false }
            .addOnFailureListener {
                scanning = false
                error = "The camera scanner is unavailable on this device. Paste the check-in link below instead."
            }
            .addOnCompleteListener { scanning = false }
    }

    ClassCheckScaffold(title = "Scan attendance", onBack = onBack) { padding ->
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
                    Text(
                        "Scan the code on screen",
                        style = MaterialTheme.typography.titleLarge,
                        color = Ink950,
                    )
                    Text(
                        "Point your camera at the QR code your lecturer is displaying. The code expires after five minutes; scan the current one.",
                        color = Slate500,
                        style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier.padding(top = 6.dp),
                    )
                    PrimaryButton(
                        text = if (scanning) "Opening scanner…" else "Open camera scanner",
                        onClick = ::startScanner,
                        loading = scanning,
                        modifier = Modifier.padding(top = 14.dp),
                    )
                    if (identityMissing) {
                        SecondaryButton(
                            text = "Set up my identity first",
                            onClick = onSetupIdentity,
                            modifier = Modifier.padding(top = 8.dp),
                        )
                    }
                }
            }

            if (error != null) {
                item {
                    AppAlert(
                        title = "Could not use that code",
                        body = error.orEmpty(),
                        tone = PillTone.Warning,
                    )
                }
            }

            item {
                SectionCard {
                    Text(
                        "Or paste the check-in link",
                        style = MaterialTheme.typography.titleMedium,
                        color = Ink950,
                    )
                    Text(
                        "Useful when the camera scanner is unavailable. The link must start with the ClassCheck address and end with /check-in.",
                        color = Slate500,
                        style = MaterialTheme.typography.bodySmall,
                        modifier = Modifier.padding(top = 4.dp),
                    )
                    OutlinedTextField(
                        value = manualLink,
                        onValueChange = {
                            manualLink = it
                            error = null
                        },
                        label = { Text("Check-in link") },
                        placeholder = { Text("https://…/check-in?session=…&token=…") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Uri,
                            imeAction = ImeAction.Done,
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 12.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = Ink950,
                            unfocusedBorderColor = Line,
                        ),
                    )
                    SecondaryButton(
                        text = "Open check-in link",
                        onClick = { handleRaw(manualLink) },
                        enabled = manualLink.isNotBlank(),
                        modifier = Modifier.padding(top = 10.dp),
                    )
                }
            }

            item {
                AccentNote(
                    "ClassCheck never opens arbitrary links. The host must be on the university allow-list and the path must be /check-in.",
                )
            }
        }
    }
}
