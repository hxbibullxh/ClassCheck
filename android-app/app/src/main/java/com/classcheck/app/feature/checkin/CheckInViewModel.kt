package com.classcheck.app.feature.checkin

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.classcheck.app.ClassCheckApp
import com.classcheck.app.core.ApiResult
import com.classcheck.app.core.AppError
import com.classcheck.app.data.local.ReceiptEntity
import com.classcheck.app.data.repository.AttendanceRepository
import com.classcheck.app.data.repository.CheckInReceipt
import com.classcheck.app.data.repository.IdentityStore
import com.classcheck.app.data.repository.ReceiptRepository
import com.classcheck.app.data.repository.SessionPreview
import com.classcheck.app.data.repository.StoredIdentity
import com.classcheck.app.domain.LocationFix
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.UUID

data class CheckInUiState(
    val previewLoading: Boolean = true,
    val preview: SessionPreview? = null,
    val previewError: AppError? = null,
    val identity: StoredIdentity = StoredIdentity(),
    val submitting: Boolean = false,
    val submitError: AppError? = null,
    val receipt: CheckInReceipt? = null,
)

class CheckInViewModel(
    private val sessionId: String,
    private val token: String,
    private val attendanceRepository: AttendanceRepository,
    private val identityStore: IdentityStore,
    private val receiptRepository: ReceiptRepository,
) : ViewModel() {

    private val _state = MutableStateFlow(CheckInUiState())
    val state: StateFlow<CheckInUiState> = _state.asStateFlow()

    init {
        loadPreview()
        viewModelScope.launch {
            val identity = identityStore.identity.first()
            _state.update { it.copy(identity = identity) }
        }
    }

    fun loadPreview() {
        viewModelScope.launch {
            _state.update { it.copy(previewLoading = true, previewError = null) }
            when (val result = attendanceRepository.preview(sessionId, token)) {
                is ApiResult.Success -> _state.update {
                    it.copy(previewLoading = false, preview = result.value, previewError = null)
                }

                is ApiResult.Failure -> _state.update {
                    it.copy(previewLoading = false, previewError = result.error)
                }
            }
        }
    }

    fun clearSubmitError() {
        _state.update { it.copy(submitError = null) }
    }

    fun submit(fix: LocationFix) {
        if (_state.value.submitting) return

        viewModelScope.launch {
            val identity = identityStore.identity.first()
            _state.update { it.copy(identity = identity) }

            if (!identity.isComplete) {
                _state.update {
                    it.copy(
                        submitError = AppError(
                            code = "IDENTITY_MISSING",
                            message = "Set up your username and registration number before checking in.",
                            retryable = false,
                        ),
                    )
                }
                return@launch
            }

            _state.update { it.copy(submitting = true, submitError = null) }

            when (
                val result = attendanceRepository.checkIn(
                    sessionId = sessionId,
                    token = token,
                    username = identity.username,
                    registrationNumber = identity.registrationNumber,
                    fix = fix,
                    idempotencyKey = UUID.randomUUID().toString(),
                )
            ) {
                is ApiResult.Success -> {
                    receiptRepository.save(
                        ReceiptEntity(
                            attendanceId = result.value.attendanceId,
                            receiptCode = result.value.receiptCode,
                            courseCode = result.value.courseCode,
                            checkedInAt = result.value.checkedInAt,
                            distanceM = result.value.distanceM,
                            sessionId = sessionId,
                            savedAt = System.currentTimeMillis(),
                        ),
                    )
                    _state.update { it.copy(submitting = false, receipt = result.value) }
                }

                is ApiResult.Failure -> {
                    _state.update { it.copy(submitting = false, submitError = result.error) }
                }
            }
        }
    }

    companion object {
        fun factory(app: ClassCheckApp, sessionId: String, token: String) = viewModelFactory {
            initializer {
                CheckInViewModel(
                    sessionId = sessionId,
                    token = token,
                    attendanceRepository = app.container.attendanceRepository,
                    identityStore = app.container.identityStore,
                    receiptRepository = app.container.receiptRepository,
                )
            }
        }
    }
}
