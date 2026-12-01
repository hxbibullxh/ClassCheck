package com.classcheck.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.classcheck.app.core.AppError
import com.classcheck.app.ui.theme.AccentDark
import com.classcheck.app.ui.theme.AccentSoft
import com.classcheck.app.ui.theme.Danger
import com.classcheck.app.ui.theme.DangerSoft
import com.classcheck.app.ui.theme.Ink900
import com.classcheck.app.ui.theme.Ink950
import com.classcheck.app.ui.theme.Line
import com.classcheck.app.ui.theme.Slate500
import com.classcheck.app.ui.theme.Success
import com.classcheck.app.ui.theme.SuccessSoft
import com.classcheck.app.ui.theme.Warning
import com.classcheck.app.ui.theme.WarningSoft

@Composable
fun BrandMark(size: Int = 32) {
    Box(
        modifier = Modifier
            .size(size.dp)
            .background(Ink950, RoundedCornerShape((size * 0.3f).dp)),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = Icons.Filled.Check,
            contentDescription = null,
            tint = Color.White,
            modifier = Modifier.size((size * 0.62f).dp),
        )
    }
}

@Composable
fun ClassCheckScaffold(
    title: String? = null,
    onBack: (() -> Unit)? = null,
    actions: @Composable RowScope.() -> Unit = {},
    content: @Composable (PaddingValues) -> Unit,
) {
    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (onBack != null) {
                    IconButton(onClick = onBack) {
                        Icon(Icons.Filled.ArrowBack, contentDescription = "Back")
                    }
                } else {
                    Spacer(Modifier.width(4.dp))
                }
                BrandMark()
                Spacer(Modifier.width(10.dp))
                Text(
                    text = title ?: "ClassCheck",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = Ink950,
                )
                Spacer(Modifier.weight(1f))
                actions()
            }
        },
        bottomBar = { Spacer(Modifier.navigationBarsPadding()) },
        content = content,
    )
}

@Composable
fun SectionCard(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, Line),
        shadowElevation = 1.dp,
    ) {
        Column(modifier = Modifier.padding(20.dp), content = content)
    }
}

@Composable
fun PrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
) {
    Button(
        onClick = onClick,
        modifier = modifier
            .fillMaxWidth()
            .heightIn(min = 52.dp),
        enabled = enabled && !loading,
        shape = MaterialTheme.shapes.medium,
        colors = ButtonDefaults.buttonColors(containerColor = Ink900, contentColor = Color.White),
    ) {
        if (loading) {
            androidx.compose.material3.CircularProgressIndicator(
                modifier = Modifier.size(18.dp),
                strokeWidth = 2.dp,
                color = Color.White,
            )
            Spacer(Modifier.width(10.dp))
            Text("Please wait…")
        } else {
            Text(text, style = MaterialTheme.typography.labelLarge)
        }
    }
}

@Composable
fun SecondaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
) {
    androidx.compose.material3.OutlinedButton(
        onClick = onClick,
        modifier = modifier
            .fillMaxWidth()
            .heightIn(min = 50.dp),
        enabled = enabled,
        shape = MaterialTheme.shapes.medium,
        border = BorderStroke(1.dp, Line),
        colors = ButtonDefaults.outlinedButtonColors(contentColor = Ink900),
    ) {
        Text(text, style = MaterialTheme.typography.labelLarge)
    }
}

enum class PillTone { Open, Closed, Warning }

@Composable
fun StatusPill(text: String, tone: PillTone = PillTone.Open) {
    val (background, foreground) = when (tone) {
        PillTone.Open -> SuccessSoft to Success
        PillTone.Closed -> Color(0xFFEEF1F5) to Slate500
        PillTone.Warning -> WarningSoft to Warning
    }
    Row(
        modifier = Modifier.background(background, RoundedCornerShape(50)),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            Modifier
                .padding(start = 10.dp)
                .size(6.dp)
                .background(foreground, RoundedCornerShape(50)),
        )
        Text(
            text = text,
            color = foreground,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.padding(start = 6.dp, end = 10.dp, top = 4.dp, bottom = 4.dp),
        )
    }
}

@Composable
fun AppAlert(
    title: String,
    body: String,
    tone: PillTone = PillTone.Warning,
    requestId: String? = null,
) {
    val (background, foreground, icon) = when (tone) {
        PillTone.Open -> Triple(SuccessSoft, Success, Icons.Filled.Check)
        PillTone.Closed -> Triple(Color(0xFFEEF1F5), Slate500, Icons.Filled.Info)
        PillTone.Warning -> Triple(DangerSoft, Danger, Icons.Filled.Warning)
    }
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(background, MaterialTheme.shapes.medium)
            .padding(14.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Icon(icon, contentDescription = null, tint = foreground, modifier = Modifier.size(20.dp))
        Column {
            Text(title, color = foreground, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
            Text(
                body,
                color = foreground.copy(alpha = 0.9f),
                fontSize = 13.sp,
                lineHeight = 19.sp,
                modifier = Modifier.padding(top = 3.dp),
            )
            if (requestId != null) {
                Text(
                    "Request ID: $requestId",
                    color = foreground.copy(alpha = 0.7f),
                    fontSize = 10.sp,
                    modifier = Modifier.padding(top = 6.dp),
                )
            }
        }
    }
}

@Composable
fun ErrorCard(error: AppError, onRetry: (() -> Unit)? = null) {
    SectionCard {
        AppAlert(
            title = "Something needs attention",
            body = error.message,
            tone = PillTone.Warning,
            requestId = error.requestId,
        )
        if (onRetry != null && error.retryable) {
            Spacer(Modifier.height(12.dp))
            PrimaryButton(text = "Try again", onClick = onRetry)
        }
    }
}

@Composable
fun EmptyState(title: String, body: String) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(Color(0xFFF8F9FB), MaterialTheme.shapes.medium)
            .padding(horizontal = 18.dp, vertical = 22.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(title, fontWeight = FontWeight.SemiBold, color = Ink950, textAlign = TextAlign.Center)
        Text(
            body,
            color = Slate500,
            fontSize = 13.sp,
            lineHeight = 19.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 4.dp),
        )
    }
}

@Composable
fun InfoRow(label: String, value: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, color = Slate500, fontSize = 13.sp)
        Spacer(Modifier.weight(1f))
        Text(
            value,
            color = Ink950,
            fontSize = 13.sp,
            fontWeight = FontWeight.Medium,
            textAlign = TextAlign.End,
        )
    }
}

@Composable
fun AccentNote(text: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(AccentSoft, MaterialTheme.shapes.medium)
            .padding(14.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Icon(Icons.Filled.Info, contentDescription = null, tint = AccentDark, modifier = Modifier.size(18.dp))
        Text(text, color = AccentDark, fontSize = 12.sp, lineHeight = 18.sp)
    }
}
