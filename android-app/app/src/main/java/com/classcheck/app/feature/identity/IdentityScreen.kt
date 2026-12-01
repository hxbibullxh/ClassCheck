package com.classcheck.app.feature.identity

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.classcheck.app.ClassCheckApp
import com.classcheck.app.ui.components.AppAlert
import com.classcheck.app.ui.components.ClassCheckScaffold
import com.classcheck.app.ui.components.InfoRow
import com.classcheck.app.ui.components.PillTone
import com.classcheck.app.ui.components.PrimaryButton
import com.classcheck.app.ui.components.SectionCard
import com.classcheck.app.ui.theme.Ink950
import com.classcheck.app.ui.theme.Line
import com.classcheck.app.ui.theme.Slate500
import com.classcheck.app.ui.theme.Warning

@Composable
fun IdentityScreen(onBack: () -> Unit, onSaved: () -> Unit) {
    val app = LocalContext.current.applicationContext as ClassCheckApp
    val viewModel: IdentityViewModel = viewModel(factory = IdentityViewModel.factory(app))
    val state by viewModel.state.collectAsStateWithLifecycle()

    LaunchedEffect(state.saved) {
        if (state.saved) onSaved()
    }

    ClassCheckScaffold(title = "Your identity", onBack = onBack) { padding ->
        if (state.loading) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding),
                contentAlignment = Alignment.Center,
            ) {
                CircularProgressIndicator()
            }
            return@ClassCheckScaffold
        }

        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 20.dp),
            contentPadding = androidx.compose.foundation.layout.PaddingValues(top = 8.dp, bottom = 36.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            item {
                SectionCard {
                    Text(
                        "Use your roster details",
                        style = MaterialTheme.typography.titleLarge,
                        color = Ink950,
                    )
                    Text(
                        "Your lecturer matches these details against the class roster when you check in. They stay on this device between sessions.",
                        color = Slate500,
                        style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier.padding(top = 6.dp),
                    )

                    OutlinedTextField(
                        value = state.username,
                        onValueChange = viewModel::onUsername,
                        label = { Text("Username") },
                        placeholder = { Text("e.g. demo.student01") },
                        singleLine = true,
                        isError = state.errors.username != null,
                        supportingText = state.errors.username?.let { { Text(it, color = Warning) } },
                        keyboardOptions = KeyboardOptions(
                            capitalization = KeyboardCapitalization.None,
                            autoCorrectEnabled = false,
                            keyboardType = KeyboardType.Text,
                            imeAction = ImeAction.Next,
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 16.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = Ink950,
                            unfocusedBorderColor = Line,
                        ),
                    )

                    OutlinedTextField(
                        value = state.registrationNumber,
                        onValueChange = viewModel::onRegistrationNumber,
                        label = { Text("Registration number") },
                        placeholder = { Text("e.g. MIU/SE/DEMO001") },
                        singleLine = true,
                        isError = state.errors.registrationNumber != null,
                        supportingText = state.errors.registrationNumber?.let {
                            { Text(it, color = Warning) }
                        } ?: {
                            Text("Capitalisation does not need to match exactly.", color = Slate500)
                        },
                        keyboardOptions = KeyboardOptions(
                            capitalization = KeyboardCapitalization.Characters,
                            autoCorrectEnabled = false,
                            keyboardType = KeyboardType.Text,
                            imeAction = ImeAction.Done,
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 6.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = Ink950,
                            unfocusedBorderColor = Line,
                        ),
                    )

                    if (state.saveError != null) {
                        Text(
                            state.saveError.orEmpty(),
                            color = Warning,
                            style = MaterialTheme.typography.bodySmall,
                            modifier = Modifier.padding(top = 8.dp),
                        )
                    }

                    PrimaryButton(
                        text = "Save my details",
                        onClick = viewModel::save,
                        loading = state.saving,
                        modifier = Modifier.padding(top = 16.dp),
                    )
                }
            }

            item {
                AppAlert(
                    title = "Not a password",
                    body = "This pair identifies you against the roster. It is not strong authentication, so do not share your registration number outside your class.",
                    tone = PillTone.Closed,
                )
            }

            item {
                SectionCard {
                    InfoRow("Stored on", "This device only")
                    InfoRow("Sent at check-in", "Username and registration number")
                    InfoRow("Background location", "Never")
                }
            }
        }
    }
}
