package com.classcheck.app.feature.home

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.List
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Place
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.classcheck.app.ClassCheckApp
import com.classcheck.app.data.local.ReceiptEntity
import com.classcheck.app.ui.components.AppAlert
import com.classcheck.app.ui.components.ClassCheckScaffold
import com.classcheck.app.ui.components.EmptyState
import com.classcheck.app.ui.components.PillTone
import com.classcheck.app.ui.components.SectionCard
import com.classcheck.app.ui.components.SecondaryButton
import com.classcheck.app.ui.formatDateTime
import com.classcheck.app.ui.theme.AccentSoft
import com.classcheck.app.ui.theme.Ink900
import com.classcheck.app.ui.theme.Ink950
import com.classcheck.app.ui.theme.Line
import com.classcheck.app.ui.theme.Slate500

@Composable
fun HomeScreen(
    onScan: () -> Unit,
    onSetupIdentity: () -> Unit,
    onHistory: () -> Unit,
    onPrivacy: () -> Unit,
) {
    val app = LocalContext.current.applicationContext as ClassCheckApp
    val viewModel: HomeViewModel = viewModel(factory = HomeViewModel.factory(app))
    val state by viewModel.state.collectAsStateWithLifecycle()

    ClassCheckScaffold(
        actions = {
            IconButton(onClick = onHistory) {
                Icon(Icons.Filled.List, contentDescription = "Receipt history")
            }
            IconButton(onClick = onPrivacy) {
                Icon(Icons.Filled.Lock, contentDescription = "Privacy and settings")
            }
        },
    ) { padding ->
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
                        text = if (state.identity.isComplete) "Ready for class" else "Welcome to ClassCheck",
                        color = Slate500,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium,
                    )
                    Text(
                        text = if (state.identity.isComplete) {
                            state.identity.username
                        } else {
                            "Attendance without the roll call."
                        },
                        style = MaterialTheme.typography.headlineMedium,
                        color = Ink950,
                        modifier = Modifier.padding(top = 4.dp),
                    )
                }
            }

            item {
                Surface(
                    color = Ink900,
                    shape = MaterialTheme.shapes.large,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.padding(22.dp)) {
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
                                "Scan attendance QR",
                                color = Color.White,
                                style = MaterialTheme.typography.titleLarge,
                            )
                        }
                        Text(
                            "Point your camera at the code your lecturer is displaying. ClassCheck checks your location once when you submit.",
                            color = Color.White.copy(alpha = 0.72f),
                            fontSize = 13.sp,
                            lineHeight = 20.sp,
                            modifier = Modifier.padding(top = 10.dp),
                        )
                        Button(
                            onClick = onScan,
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 52.dp)
                                .padding(top = 16.dp),
                            shape = MaterialTheme.shapes.medium,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = Color.White,
                                contentColor = Ink900,
                            ),
                        ) {
                            Text("Open scanner", style = MaterialTheme.typography.labelLarge)
                        }
                    }
                }
            }

            if (!state.identity.isComplete) {
                item {
                    SectionCard {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Filled.Person, contentDescription = null, tint = Ink900)
                            Spacer(Modifier.width(10.dp))
                            Text(
                                "Set up your identity",
                                style = MaterialTheme.typography.titleMedium,
                                color = Ink950,
                            )
                        }
                        Text(
                            "Enter the username and registration number your lecturer has on the roster. You only need to do this once.",
                            color = Slate500,
                            fontSize = 13.sp,
                            lineHeight = 20.sp,
                            modifier = Modifier.padding(top = 6.dp),
                        )
                        SecondaryButton(
                            text = "Enter my details",
                            onClick = onSetupIdentity,
                            modifier = Modifier.padding(top = 12.dp),
                        )
                    }
                }
            } else {
                item {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(AccentSoft, MaterialTheme.shapes.medium)
                            .padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(Icons.Filled.Check, contentDescription = null, tint = Ink900, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(10.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                state.identity.username,
                                fontWeight = FontWeight.SemiBold,
                                color = Ink900,
                                fontSize = 14.sp,
                            )
                            Text(
                                "Roster identity saved on this device",
                                color = Slate500,
                                fontSize = 12.sp,
                            )
                        }
                        IconButton(onClick = onSetupIdentity) {
                            Icon(Icons.Filled.Person, contentDescription = "Edit identity", tint = Ink900)
                        }
                    }
                }
            }

            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        "Recent receipts",
                        style = MaterialTheme.typography.titleMedium,
                        color = Ink950,
                    )
                    Spacer(Modifier.weight(1f))
                    Text(
                        "${state.receipts.size} saved",
                        color = Slate500,
                        fontSize = 12.sp,
                    )
                }
            }

            if (state.receipts.isEmpty()) {
                item {
                    EmptyState(
                        title = "No receipts yet",
                        body = "After the server confirms a check-in, your receipt code appears here — on this device only.",
                    )
                }
            } else {
                items(count = minOf(3, state.receipts.size)) { index ->
                    ReceiptCard(state.receipts[index])
                }
                if (state.receipts.size > 3) {
                    item {
                        SecondaryButton(text = "View all receipts", onClick = onHistory)
                    }
                }
            }

            item {
                AppAlert(
                    title = "One location check, no tracking",
                    body = "ClassCheck reads your location once when you tap verify. It never tracks you in the background and stores no raw coordinates.",
                    tone = PillTone.Closed,
                )
            }
        }
    }
}

@Composable
private fun ReceiptCard(receipt: ReceiptEntity) {
    Surface(
        color = Color.White,
        shape = MaterialTheme.shapes.medium,
        border = androidx.compose.foundation.BorderStroke(1.dp, Line),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Row(
            modifier = Modifier.padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Surface(color = AccentSoft, shape = RoundedCornerShape(12.dp)) {
                Icon(
                    Icons.Filled.Check,
                    contentDescription = null,
                    tint = Ink900,
                    modifier = Modifier
                        .padding(9.dp)
                        .size(20.dp),
                )
            }
            Spacer(Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    receipt.courseCode,
                    fontWeight = FontWeight.SemiBold,
                    color = Ink950,
                    fontSize = 14.sp,
                )
                Text(
                    formatDateTime(receipt.checkedInAt),
                    color = Slate500,
                    fontSize = 12.sp,
                )
            }
            Text(
                receipt.receiptCode.take(8),
                color = Slate500,
                fontSize = 11.sp,
                fontFamily = androidx.compose.ui.text.font.FontFamily.Monospace,
            )
        }
    }
}
