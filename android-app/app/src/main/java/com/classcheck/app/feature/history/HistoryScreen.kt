package com.classcheck.app.feature.history

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.classcheck.app.ClassCheckApp
import com.classcheck.app.data.local.ReceiptEntity
import com.classcheck.app.ui.components.AppAlert
import com.classcheck.app.ui.components.ClassCheckScaffold
import com.classcheck.app.ui.components.EmptyState
import com.classcheck.app.ui.components.PillTone
import com.classcheck.app.ui.components.PrimaryButton
import com.classcheck.app.ui.components.SecondaryButton
import com.classcheck.app.ui.components.StatusPill
import com.classcheck.app.ui.formatDateTime
import com.classcheck.app.ui.theme.Ink950
import com.classcheck.app.ui.theme.Line
import com.classcheck.app.ui.theme.Slate500
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

@Composable
fun HistoryScreen(
    onBack: () -> Unit,
    onScan: () -> Unit,
) {
    val app = LocalContext.current.applicationContext as ClassCheckApp
    val receipts by app.container.receiptRepository.receipts
        .collectAsStateWithLifecycle(initialValue = emptyList())
    val scope = rememberCoroutineScope()
    var confirmClear by remember { mutableStateOf(false) }

    if (confirmClear) {
        AlertDialog(
            onDismissRequest = { confirmClear = false },
            title = { Text("Clear receipt history?") },
            text = {
                Text(
                    "This removes the ${receipts.size} cached receipt${if (receipts.size == 1) "" else "s"} " +
                        "from this device. Your official attendance record is unaffected.",
                )
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        confirmClear = false
                        scope.launch { app.container.receiptRepository.clear() }
                    },
                ) {
                    Text("Clear receipts")
                }
            },
            dismissButton = {
                TextButton(onClick = { confirmClear = false }) {
                    Text("Keep them")
                }
            },
        )
    }

    ClassCheckScaffold(title = "Receipts", onBack = onBack) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 20.dp),
            contentPadding = PaddingValues(top = 8.dp, bottom = 36.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                Column {
                    Text(
                        "Your attendance receipts",
                        style = MaterialTheme.typography.headlineMedium,
                        color = Ink950,
                    )
                    Text(
                        "Locally cached confirmations from this device. Clearing them does not change your official attendance.",
                        color = Slate500,
                        style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier.padding(top = 6.dp),
                    )
                }
            }

            if (receipts.isEmpty()) {
                item {
                    EmptyState(
                        title = "No receipts yet",
                        body = "After the server confirms a check-in, the receipt appears here. Scan your lecturer's QR code to get started.",
                    )
                }
                item {
                    PrimaryButton(text = "Scan attendance", onClick = onScan)
                }
            } else {
                item {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            "${receipts.size} confirmed",
                            color = Slate500,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium,
                        )
                        Spacer(Modifier.weight(1f))
                        TextButton(onClick = { confirmClear = true }) {
                            Text("Clear history", color = Slate500)
                        }
                    }
                }

                items(receipts, key = { it.attendanceId }) { receipt ->
                    ReceiptRow(receipt)
                }

                item {
                    SecondaryButton(text = "Scan another attendance", onClick = onScan)
                }
            }

            item {
                AppAlert(
                    title = "Local cache only",
                    body = "These records live in this app's private storage. They are not a cloud backup and disappear if you uninstall ClassCheck or clear its data.",
                    tone = PillTone.Closed,
                )
            }
        }
    }
}

@Composable
private fun ReceiptRow(receipt: ReceiptEntity) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = MaterialTheme.colorScheme.surface,
        shape = MaterialTheme.shapes.medium,
        border = BorderStroke(1.dp, Line),
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    Icons.Filled.Check,
                    contentDescription = null,
                    tint = com.classcheck.app.ui.theme.Success,
                    modifier = Modifier.padding(end = 8.dp),
                )
                Text(
                    receipt.courseCode,
                    fontWeight = FontWeight.SemiBold,
                    color = Ink950,
                    fontSize = 15.sp,
                )
                Spacer(Modifier.weight(1f))
                StatusPill(text = "Recorded", tone = PillTone.Open)
            }

            Text(
                formatDateTime(receipt.checkedInAt),
                color = Slate500,
                fontSize = 12.sp,
                modifier = Modifier.padding(top = 6.dp),
            )

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    receipt.receiptCode,
                    color = Ink950,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 13.sp,
                    modifier = Modifier.weight(1f),
                )
                Spacer(Modifier.width(8.dp))
                Text(
                    "${receipt.distanceM.roundToInt()} m",
                    color = Slate500,
                    fontSize = 12.sp,
                )
            }
        }
    }
}
